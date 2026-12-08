/**
 * Tests: Magazine — team-based editors, canvas placement, chat access.
 *
 * Business rules covered:
 *  - Assigning a team makes every active member an editor.
 *  - Only assigned team members (and the teacher) can edit/position blocks.
 *  - Chat is limited to editors.
 *  - New blocks receive staggered canvas positions.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import {
  connectTestDB,
  disconnectTestDB,
  clearCollections,
  createTeacher,
  createStudent,
  createGroup,
  assignTeacherToGroup,
  enrollStudent,
} from "./helpers/db";
import { Team } from "../models/Team";
import { Magazine } from "../models/Magazine";
import { MagazinePage } from "../models/MagazinePage";
import { MagazineBlock } from "../models/MagazineBlock";
import { MagazineMessage } from "../models/MagazineMessage";
import * as MagazineService from "../modules/magazine/magazine.service";
import { Role } from "../types";

beforeAll(connectTestDB);
afterAll(disconnectTestDB);

beforeEach(async () => {
  await clearCollections();
  await Promise.all([
    Team.deleteMany({}),
    Magazine.deleteMany({}),
    MagazinePage.deleteMany({}),
    MagazineBlock.deleteMany({}),
    MagazineMessage.deleteMany({}),
  ]);
});

async function setup() {
  const teacher = await createTeacher();
  const member = await createStudent("1");
  const outsider = await createStudent("2");

  const group = await createGroup(String(teacher._id));
  await assignTeacherToGroup(String(group._id), String(teacher._id));
  await enrollStudent(String(group._id), String(member._id));
  await enrollStudent(String(group._id), String(outsider._id));

  const team = await Team.create({
    name: "فريق المجلة",
    classroom: group._id,
    teacher: teacher._id,
    members: [member._id],
  });

  const groupId = String(group._id);
  const teacherId = String(teacher._id);
  const memberId = String(member._id);
  const outsiderId = String(outsider._id);
  const teamId = String(team._id);

  return { group, teacher, member, outsider, team, groupId, teacherId, memberId, outsiderId, teamId };
}

describe("Magazine team editors", () => {
  it("makes every member of an assigned team an editor", async () => {
    const { groupId, teacherId, memberId, outsiderId, teamId } = await setup();

    await MagazineService.setEditors(groupId, teacherId, Role.TEACHER, {
      teamIds: [teamId],
    });

    const memberView = await MagazineService.getMagazine(groupId, memberId, Role.STUDENT);
    expect(memberView.isEditor).toBe(true);

    await MagazineService.setPublished(groupId, teacherId, Role.TEACHER, {
      isPublished: true,
    });

    const outsiderView = await MagazineService.getMagazine(groupId, outsiderId, Role.STUDENT);
    expect(outsiderView.isEditor).toBe(false);
  });

  it("rejects a team that belongs to another group", async () => {
    const { groupId, teacherId } = await setup();
    const otherTeacher = await createTeacher("9");
    const otherGroup = await createGroup(String(otherTeacher._id));
    const foreignTeam = await Team.create({
      name: "فريق آخر",
      classroom: otherGroup._id,
      teacher: otherTeacher._id,
      members: [],
    });

    await expect(
      MagazineService.setEditors(groupId, teacherId, Role.TEACHER, {
        teamIds: [String(foreignTeam._id)],
      })
    ).rejects.toMatchObject({ statusCode: 400 });
  });
});

describe("Magazine free-form canvas", () => {
  it("lets a team member position blocks and blocks outsiders", async () => {
    const { groupId, teacherId, memberId, outsiderId, teamId } = await setup();

    await MagazineService.setEditors(groupId, teacherId, Role.TEACHER, {
      teamIds: [teamId],
    });

    const page = await MagazineService.addPage(groupId, teacherId, Role.TEACHER);
    const pageId = String(page._id);

    await MagazineService.updatePage(groupId, pageId, teacherId, Role.TEACHER, {
      layout: "canvas",
    });

    const block = await MagazineService.addTextBlock(
      groupId,
      pageId,
      memberId,
      Role.STUDENT,
      { content: "نص قابل للتحريك" }
    );

    const updated = await MagazineService.updateBlockPosition(
      groupId,
      String(block._id),
      memberId,
      Role.STUDENT,
      { canvasX: 24, canvasY: 18, canvasW: 60, canvasH: 220, zIndex: 7 }
    );

    expect(updated.canvasX).toBe(24);
    expect(updated.canvasY).toBe(18);
    expect(updated.canvasW).toBe(60);
    expect(updated.canvasH).toBe(220);

    await expect(
      MagazineService.updateBlockPosition(
        groupId,
        String(block._id),
        outsiderId,
        Role.STUDENT,
        { canvasX: 10 }
      )
    ).rejects.toMatchObject({ statusCode: 403 });

    await expect(
      MagazineService.addTextBlock(groupId, pageId, outsiderId, Role.STUDENT, {
        content: "طالب غير مسؤول",
      })
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("persists the new page layout and staggers new blocks", async () => {
    const { groupId, teacherId } = await setup();

    const page = await MagazineService.addPage(groupId, teacherId, Role.TEACHER);
    const pageId = String(page._id);

    await MagazineService.updatePage(groupId, pageId, teacherId, Role.TEACHER, {
      layout: "canvas",
    });

    const first = await MagazineService.addTextBlock(
      groupId, pageId, teacherId, Role.TEACHER, { content: "الأول" }
    );
    const second = await MagazineService.addTextBlock(
      groupId, pageId, teacherId, Role.TEACHER, { content: "الثاني" }
    );

    expect(first.canvasY).not.toBe(second.canvasY);

    const view = await MagazineService.getMagazine(groupId, teacherId, Role.TEACHER);
    expect(view.pages[0]?.layout).toBe("canvas");
  });
});

describe("Magazine chat access", () => {
  it("allows assigned team members to chat and rejects others", async () => {
    const { groupId, teacherId, memberId, outsiderId, teamId } = await setup();

    await MagazineService.setEditors(groupId, teacherId, Role.TEACHER, {
      teamIds: [teamId],
    });

    const message = await MagazineService.sendMessage(
      groupId,
      memberId,
      Role.STUDENT,
      "رسالة من فريق المجلة"
    );
    expect(message?.content).toBe("رسالة من فريق المجلة");

    const messages = await MagazineService.getMessages(groupId, memberId, Role.STUDENT);
    expect(messages).toHaveLength(1);

    await expect(
      MagazineService.getMessages(groupId, outsiderId, Role.STUDENT)
    ).rejects.toMatchObject({ statusCode: 403 });

    await expect(
      MagazineService.sendMessage(groupId, outsiderId, Role.STUDENT, "محاولة")
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("revokes chat access when the team is unassigned", async () => {
    const { groupId, teacherId, memberId, teamId } = await setup();

    await MagazineService.setEditors(groupId, teacherId, Role.TEACHER, {
      teamIds: [teamId],
    });
    await MagazineService.setEditors(groupId, teacherId, Role.TEACHER, {
      teamIds: [],
    });

    await expect(
      MagazineService.getMessages(groupId, memberId, Role.STUDENT)
    ).rejects.toMatchObject({ statusCode: 403 });
  });
});
