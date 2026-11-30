import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const AUDIO_ASSETS_DIR = path.join(__dirname, "../../assets/audio");