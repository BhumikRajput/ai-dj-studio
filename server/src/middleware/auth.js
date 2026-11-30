import passport from "passport";
import { ROLES } from "../utils/roles.js";

export { issueAuthTokens, signAccessToken } from "../services/authTokens.js";

export function requireAuth(req, res, next) {
  passport.authenticate("jwt", { session: false }, (err, user) => {
    if (err) {
      return next(err);
    }
    if (!user) {
      return res.status(401).json({ error: "Authentication required" });
    }
    req.user = user;
    next();
  })(req, res, next);
}

export function requireRole(...allowed) {
  const set = new Set(allowed);
  return (req, res, next) => {
    if (!req.user || !set.has(req.user.role)) {
      return res.status(403).json({ error: "Insufficient permissions" });
    }
    next();
  };
}

export function requireRoleAtLeast(minimumRole) {
  const order = ROLES.indexOf(minimumRole);
  return (req, res, next) => {
    const userOrder = ROLES.indexOf(req.user?.role);
    if (userOrder < 0 || userOrder < order) {
      return res.status(403).json({ error: "Insufficient permissions" });
    }
    next();
  };
}