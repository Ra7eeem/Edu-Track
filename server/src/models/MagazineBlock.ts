import mongoose, { Document, Schema, Model } from "mongoose";

export type BlockKind = "text" | "image" | "video";
export type BlockAlign = "start" | "center" | "end";
export type BlockTextStyle = "body" | "heading" | "quote" | "caption";

export interface IMagazineBlock extends Document {
  _id:     mongoose.Types.ObjectId;
  page:    mongoose.Types.ObjectId;
  magazine: mongoose.Types.ObjectId;
  kind:    BlockKind;
  order:   number;

  // layout controls (flow)
  align:     BlockAlign;
  fontSize:  number;
  textStyle: BlockTextStyle;
  width:     number;

  // ── Free-form canvas position ──────────────────────────
  // All percentages of the page canvas (794×1123 reference)
  canvasX:   number;   // 0–90  (% from left edge)
  canvasY:   number;   // 0–90  (% from top  edge)
  canvasW:   number;   // 5–100 (% width)
  canvasH:   number;   // px height on the canvas (20–1200)
  zIndex:    number;   // 1–100 stacking order
  rotation:  number;   // −45 to +45 degrees

  // text
  title?:   string | null;
  content?: string | null;

  // image / video
  storageKey?: string | null;
  publicUrl?:  string | null;
  alt?:        string | null;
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
    align:       { type: String, enum: ["start", "center", "end"],  default: "start" },
    fontSize:    { type: Number, min: 12, max: 48,  default: 16 },
    textStyle:   { type: String, enum: ["body", "heading", "quote", "caption"], default: "body" },
    width:       { type: Number, min: 25, max: 100, default: 100 },
    // canvas free-form position
    canvasX:     { type: Number, min: 0,   max: 90,   default: 5   },
    canvasY:     { type: Number, min: 0,   max: 90,   default: 5   },
    canvasW:     { type: Number, min: 5,   max: 100,  default: 40  },
    canvasH:     { type: Number, min: 20,  max: 1200, default: 160 },
    zIndex:      { type: Number, min: 1,   max: 100,  default: 1   },
    rotation:    { type: Number, min: -45, max: 45,   default: 0   },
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
