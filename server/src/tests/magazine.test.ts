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
import { MagazinePresence } from "../models/MagazinePresence";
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
    MagazinePresence.deleteMany({}),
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

describe("Magazine appearance colors", () => {
  it("lets an assigned editor set magazine-wide colors and persists them", async () => {
    const { groupId, teacherId, memberId, outsiderId, teamId } = await setup();

    await MagazineService.setEditors(groupId, teacherId, Role.TEACHER, {
      teamIds: [teamId],
    });

    const updated = await MagazineService.updateAppearance(
      groupId,
      memberId,
      Role.STUDENT,
      { backgroundColor: "#FBEAEF", textColor: "#4A1D2B" }
    );
    expect(updated.backgroundColor).toBe("#FBEAEF");
    expect(updated.textColor).toBe("#4A1D2B");

    const view = await MagazineService.getMagazine(groupId, teacherId, Role.TEACHER);
    expect(view.magazine.backgroundColor).toBe("#FBEAEF");
    expect(view.magazine.textColor).toBe("#4A1D2B");

    await expect(
      MagazineService.updateAppearance(groupId, outsiderId, Role.STUDENT, {
        backgroundColor: "#000000",
      })
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("clears the color overrides back to the page themes", async () => {
    const { groupId, teacherId } = await setup();

    await MagazineService.updateAppearance(groupId, teacherId, Role.TEACHER, {
      backgroundColor: "#0F172A",
      textColor: "#E8EDF7",
    });
    const cleared = await MagazineService.updateAppearance(
      groupId,
      teacherId,
      Role.TEACHER,
      { backgroundColor: null, textColor: null }
    );

    expect(cleared.backgroundColor).toBeNull();
    expect(cleared.textColor).toBeNull();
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

  it("saves staged drag positions in one batch and rejects outsiders", async () => {
    const { groupId, teacherId, memberId, outsiderId, teamId } = await setup();

    await MagazineService.setEditors(groupId, teacherId, Role.TEACHER, {
      teamIds: [teamId],
    });

    const page = await MagazineService.addPage(groupId, teacherId, Role.TEACHER);
    const pageId = String(page._id);
    const first = await MagazineService.addTextBlock(
      groupId, pageId, teacherId, Role.TEACHER, { content: "الأول" }
    );
    const second = await MagazineService.addTextBlock(
      groupId, pageId, teacherId, Role.TEACHER, { content: "الثاني" }
    );

    const result = await MagazineService.updateBlockPositions(
      groupId,
      memberId,
      Role.STUDENT,
      {
        positions: [
          { blockId: String(first._id), canvasX: 12, canvasY: 20, canvasW: 50, canvasH: 200, zIndex: 4 },
          { blockId: String(second._id), canvasX: 30, canvasY: 55 },
        ],
      }
    );
    expect(result.saved).toBe(2);

    const view = await MagazineService.getMagazine(groupId, memberId, Role.STUDENT);
    const saved = view.pages[0]?.blocks ?? [];
    expect(saved.find((b) => String(b._id) === String(first._id))?.canvasX).toBe(12);
    expect(saved.find((b) => String(b._id) === String(second._id))?.canvasY).toBe(55);

    await expect(
      MagazineService.updateBlockPositions(
        groupId,
        outsiderId,
        Role.STUDENT,
        { positions: [{ blockId: String(first._id), canvasX: 5 }] }
      )
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("rejects a batch that mixes in blocks from another magazine", async () => {
    const { groupId, teacherId } = await setup();
    const otherTeacher = await createTeacher("9");
    const otherGroup = await createGroup(String(otherTeacher._id));
    await assignTeacherToGroup(String(otherGroup._id), String(otherTeacher._id));

    const page = await MagazineService.addPage(groupId, teacherId, Role.TEACHER);
    const foreignPage = await MagazineService.addPage(
      String(otherGroup._id),
      String(otherTeacher._id),
      Role.TEACHER
    );
    const ownBlock = await MagazineService.addTextBlock(
      groupId, String(page._id), teacherId, Role.TEACHER, { content: "داخل" }
    );
    const foreignBlock = await MagazineService.addTextBlock(
      String(otherGroup._id),
      String(foreignPage._id),
      String(otherTeacher._id),
      Role.TEACHER,
      { content: "خارج" }
    );

    await expect(
      MagazineService.updateBlockPositions(groupId, teacherId, Role.TEACHER, {
        positions: [
          { blockId: String(ownBlock._id), canvasX: 10 },
          { blockId: String(foreignBlock._id), canvasX: 20 },
        ],
      })
    ).rejects.toMatchObject({ statusCode: 400 });
  });
});

describe("Magazine editor presence", () => {
  it("reports other active editors by name and ignores stale presence", async () => {
    const { groupId, teacherId, memberId, outsiderId, teamId } = await setup();
    const second = await createStudent("3");
    await enrollStudent(groupId, String(second._id));
    await Team.updateOne({ _id: teamId }, { $push: { members: second._id } });

    await MagazineService.setEditors(groupId, teacherId, Role.TEACHER, {
      teamIds: [teamId],
    });

    // First editor beats; nobody else is active yet.
    const firstBeat = await MagazineService.heartbeatPresence(groupId, memberId, Role.STUDENT);
    expect(firstBeat.others).toHaveLength(0);

    // Second editor beats and sees the first editor by name.
    const secondBeat = await MagazineService.heartbeatPresence(
      groupId, String(second._id), Role.STUDENT
    );
    expect(secondBeat.others.map((editor) => editor.name)).toContain("طالب 1");

    // A non-editor cannot register presence.
    await expect(
      MagazineService.heartbeatPresence(groupId, outsiderId, Role.STUDENT)
    ).rejects.toMatchObject({ statusCode: 403 });

    // Leaving removes the editor from the list.
    await MagazineService.leavePresence(groupId, memberId, Role.STUDENT);
    const afterLeave = await MagazineService.heartbeatPresence(
      groupId, String(second._id), Role.STUDENT
    );
    expect(afterLeave.others).toHaveLength(0);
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
