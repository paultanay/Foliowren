import { Router, type IRouter } from "express";
import healthRouter from "./health";
import websitesRouter from "./websites";
import scansRouter from "./scans";
import monitoringRouter from "./monitoring";
import alertsRouter from "./alerts";
import reportsRouter from "./reports";
import policiesRouter from "./policies";
import dashboardRouter from "./dashboard";
import teamRouter from "./team";
import developerRouter from "./developer";
import auditLogsRouter from "./auditLogs";
import organizationsRouter from "./organizations";

const router: IRouter = Router();

// Express parameter hooks are scoped to the router declaring the route.
for (const child of [websitesRouter, scansRouter, monitoringRouter, alertsRouter,
  reportsRouter, policiesRouter, teamRouter, developerRouter]) {
  for (const name of ["id", "websiteId", "scanId", "findingId"]) {
    child.param(name, (_req, res, next, value: string) => {
      if (!/^[1-9]\d{0,9}$/.test(value) || Number(value) > 2147483647) {
        return res.status(400).json({ error: "Expected a positive integer ID" });
      }
      return next();
    });
  }
}

router.use(healthRouter);
router.use("/websites", websitesRouter);
router.use("/", scansRouter);
router.use("/", monitoringRouter);
router.use("/alerts", alertsRouter);
router.use("/reports", reportsRouter);
router.use("/policies", policiesRouter);
router.use("/dashboard", dashboardRouter);
router.use("/team", teamRouter);
router.use("/developer", developerRouter);
router.use("/audit-logs", auditLogsRouter);
router.use("/", organizationsRouter);

export default router;
