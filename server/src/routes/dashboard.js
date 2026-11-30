import { Router } from "express";
import { DjLounge } from "../models/DjLounge.js";
import { requireAuth } from "../middleware/auth.js";
import { buildTasteProfile } from "../services/tasteProfile.js";
import { buildRecommendations } from "../services/recommendations.js";
import { buildSessionAnalyticsFromLoungeOnly } from "../services/sessionAnalytics.js";

const router = Router();

function withAnalytics(lounge) {
  const json = lounge.toPublicJSON();
  if (lounge.sessionAnalytics) {
    json.sessionAnalytics = lounge.sessionAnalytics;
  }
  return json;
}

router.get("/", requireAuth, async (req, res) => {
  const uid = req.user._id;
  const all = await DjLounge.find({
    $or: [{ hostUserId: uid }, { participantIds: uid }],
  }).sort({ updatedAt: -1 });

  const hosted = [];
  const attended = [];
  const quickRejoin = [];

  for (const lounge of all) {
    if (lounge.status === "ended" && !lounge.sessionAnalytics) {
      lounge.sessionAnalytics = buildSessionAnalyticsFromLoungeOnly(lounge);
      await DjLounge.updateOne(
        { _id: lounge._id },
        { $set: { sessionAnalytics: lounge.sessionAnalytics }, $unset: { sessionStatsDraft: "" } }
      );
    }
    const json = withAnalytics(lounge);
    const isHost = lounge.hostUserId.equals(uid);
    if (isHost) hosted.push({ ...json, relation: "hosted" });
    else attended.push({ ...json, relation: "attended" });
    if (lounge.status === "live") {
      quickRejoin.push(json);
    }
  }

  const tasteProfile = await buildTasteProfile(uid);
  const recommendations = await buildRecommendations(uid, tasteProfile);

  res.json({
    tasteProfile,
    recommendations,
    lounges: { hosted, attended, quickRejoin },
  });
});

export default router;