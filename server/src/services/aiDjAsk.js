export function answerTrackQuestion(track, question) {
  const q = String(question || "").trim();
  if (!q) return { error: "question is required" };

  const timeline = track?.timeline || [];
  const keywords = q
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 3);

  const scored = timeline.map((entry) => {
    const text = String(entry.text || "").toLowerCase();
    let hits = 0;
    for (const w of keywords) {
      if (text.includes(w)) hits += 1;
    }
    return { entry, hits };
  });
  scored.sort((a, b) => b.hits - a.hits);

  const pick = scored.find((s) => s.hits > 0)?.entry || timeline[0];
  if (!pick) {
    return {
      answer:
        "I don't have lore indexed for this track yet — try asking after the host adds timeline metadata.",
      sourceEvents: [],
    };
  }

  const cite = { ts: pick.ts, type: pick.type, text: pick.text };
  let answer = pick.text;
  if (/sample|where.*from/i.test(q)) {
    answer = `From the track notes: ${pick.text}`;
  } else if (/who|artist|produce/i.test(q)) {
    answer = `${track.title} by ${track.artist}. ${pick.text}`;
  } else {
    answer = pick.text;
  }

  return { answer, sourceEvents: [cite] };
}