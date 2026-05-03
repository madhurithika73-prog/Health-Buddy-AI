import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import remindersRouter from "./reminders";
import chatRouter from "./chat";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(remindersRouter);
router.use(chatRouter);
router.use(dashboardRouter);

export default router;
