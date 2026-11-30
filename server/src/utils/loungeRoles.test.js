import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { isLoungeHostOrCoHost } from "./loungeRoles.js";

test("co-DJ is treated as host-capable for lounge actions", () => {
  const hostId = new mongoose.Types.ObjectId();
  const coId = new mongoose.Types.ObjectId();
  const lounge = {
    hostUserId: hostId,
    coHostUserIds: [coId],
  };
  assert.equal(isLoungeHostOrCoHost(lounge, coId), true);
  assert.equal(isLoungeHostOrCoHost(lounge, hostId), true);
  assert.equal(isLoungeHostOrCoHost(lounge, new mongoose.Types.ObjectId()), false);
});