import 'dotenv/config';
import express from 'express';
import { createServer } from 'http';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { authRouter } from './modules/auth/auth.router';
import { usersRouter } from './modules/users/users.router';
import { messagingRouter } from './modules/messaging/messaging.router';
import { groupsRouter } from './modules/groups/groups.router';
import { storiesRouter } from './modules/stories/stories.router';
import { privacyRouter } from './modules/privacy/privacy.router';
import { walletRouter } from './modules/wallet/wallet.router';
import { mediaRouter } from './modules/media/media.router';
import { aiRouter } from './modules/ai/ai.router';
import { ajoRouter } from './modules/ajo/ajo.router';
import { createSocketServer } from './modules/messaging/socket.server';
import { startCronJobs } from './lib/queues';

const app = express();
const httpServer = createServer(app);

// Bootstrap Socket.io (must happen before routes, after httpServer creation)
const io = createSocketServer(httpServer);
app.set('io', io); // Make io accessible in controllers via req.app.get('io')

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') ?? ['http://localhost:3000'],
  credentials: true,
}));

// Request logging (mask phone numbers)
app.use(morgan('combined', {
  stream: {
    write: (message: string) =>
      // Mask Nigerian phone numbers in logs: +2348012345678 → +234801***5678
      console.log(message.replace(/\+234\d{3}(\d{3})\d{4}/g, '+234***$1****').trim()),
  },
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/health', (_req, res) => {
  res.json({
    success: true,
    data: {
      status: 'ok',
      version: process.env.npm_package_version ?? '0.1.0',
      environment: process.env.NODE_ENV ?? 'development',
    },
  });
});

// Routers
app.use('/auth', authRouter);
app.use('/users', usersRouter);
app.use('/messages', messagingRouter);
app.use('/groups', groupsRouter);
app.use('/stories', storiesRouter);
app.use('/privacy', privacyRouter);
app.use('/wallet', walletRouter);
app.use('/media', mediaRouter);
app.use('/ai', aiRouter);
app.use('/ajo', ajoRouter);

const PORT = Number(process.env.PORT) || 3001;

httpServer.listen(PORT, async () => {
  console.log(`[Toriapp API] Server running on port ${PORT}`);
  await startCronJobs();
});

export { app, httpServer };
