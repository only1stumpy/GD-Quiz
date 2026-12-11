export type LevelData = {
  list?: import("@/lib/lists").ListId;
  id: number;
  ingame_id: number;
  placement: number;
  name: string;
  points: number;
  list_percent: number;
  length: number;
  holder: string;
  verification_url: string;
  date_created: string;
}

export type LevelChoice = Pick<LevelData, "id" | "placement" | "name" | "holder">;
