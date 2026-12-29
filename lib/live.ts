import { liveDb } from "./db.ts";
import { bedrockModel } from "./model.ts";
import { createService } from "./service.ts";

export const service = createService(liveDb, bedrockModel());
