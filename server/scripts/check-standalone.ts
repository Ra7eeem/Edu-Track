import "dotenv/config"
import mongoose from "mongoose"
import { Group } from "../src/models/Group"
import { Magazine } from "../src/models/Magazine"
import { MagazinePage } from "../src/models/MagazinePage"
import { MagazineBlock } from "../src/models/MagazineBlock"

async function main() {
  await mongoose.connect(process.env.MONGODB_URI!)
  const groups = await Group.find({}).lean()
  for (const g of groups) {
    const mag = await Magazine.findOne({ group: g._id }).lean()
    const pages = mag ? await MagazinePage.find({ magazine: mag._id }).lean() : []
    const blocks = mag ? await MagazineBlock.find({ magazine: mag._id }).lean() : []
    console.log(JSON.stringify({ group: g.name, id: String(g._id), magazine: mag && String(mag._id), published: mag?.isPublished, pages: pages.map((p) => ({ id: String(p._id), title: p.title, order: p.order })), blocks: blocks.length }))
  }
  await mongoose.disconnect()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
