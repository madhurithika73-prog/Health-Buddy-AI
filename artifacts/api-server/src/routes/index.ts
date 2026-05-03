import { Router, type IRouter } from "express";
import healthRouter from "./health";
import remindersRouter from "./reminders";
import chatRouter from "./chat";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

router.use(healthRouter);
router.use(remindersRouter);
router.use(chatRouter);
router.use(dashboardRouter);

export default router;
