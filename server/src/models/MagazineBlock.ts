import mongoose, { Document, Schema, Model } from "mongoose";

export type BlockKind = "text" | "image" | "video";
export type BlockAlign = "start" | "center" | "end";
export type BlockTextStyle = "body" | "heading" | "quote" | "caption";

export interface IMagazineBlock extends Document {
  _id:     mongoose.Types.ObjectId;
  page:    mongoose.Types.ObjectId;     // ref MagazinePage
  magazine: mongoose.Types.ObjectId;   // denormalised for fast deletes
  kind:    BlockKind;
  order:   number;                     // position within the page

  // layout controls
  align:     BlockAlign;
  fontSize:  number;                   // 12–48, used by text blocks
  textStyle: BlockTextStyle;           // body / heading / quote / caption
  width:     number;                   // 25–100 (% of the page width), media blocks

  // text
  title?:   string | null;
  content?: string | null;

  // image / video uploaded to Tigris
  storageKey?: string | null;          // magazines/{groupId}/{uuid}.{ext}
  publicUrl?:  string | null;          // https://fly.storage.tigris.dev/...
  alt?:        string | null;          // required for image blocks

  // video — may be a Tigris key OR a YouTube URL
  youtubeUrl?: string | null;

  createdAt: Date;
  updatedAt: Date;
}

const magazineBlockSchema = new Schema<IMagazineBlock>(
  {
    page:        { type: Schema.Types.ObjectId, ref: "MagazinePage", required: true },
    magazine:    { type: Schema.Types.ObjectId, ref: "Magazine",     required: true },
    kind:        { type: String, enum: ["text", "image", "video"],   required: true },
    order:       { type: Number, required: true, min: 1 },
    align:       { type: String, enum: ["start", "center", "end"], default: "start" },
    fontSize:    { type: Number, min: 12, max: 48, default: 16 },
    textStyle:   { type: String, enum: ["body", "heading", "quote", "caption"], default: "body" },
    width:       { type: Number, min: 25, max: 100, default: 100 },
    title:       { type: String, trim: true, maxlength: 200,  default: null },
    content:     { type: String, trim: true, maxlength: 5000, default: null },
    storageKey:  { type: String, default: null },
    publicUrl:   { type: String, default: null },
    alt:         { type: String, trim: true, maxlength: 300, default: null },
    youtubeUrl:  { type: String, default: null },
  },
  { timestamps: true }
);

magazineBlockSchema.index({ page: 1, order: 1 });
magazineBlockSchema.index({ magazine: 1 });

export const MagazineBlock: Model<IMagazineBlock> =
  mongoose.models.MagazineBlock ??
  mongoose.model<IMagazineBlock>("MagazineBlock", magazineBlockSchema);
