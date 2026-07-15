import cluster from 'node:cluster';
import os from 'node:os';
import { startServer } from './src/app.js';

const NUM_WORKERS = os.cpus().length;

if (cluster.isPrimary && process.env.CLUSTER === '1') {
  console.log(`Fast Food - Démarrage de ${NUM_WORKERS} workers...`);
  for (let i = 0; i < NUM_WORKERS; i++) cluster.fork();
  cluster.on('exit', (worker) => {
    console.log(`Worker ${worker.process.pid} arrêté, relance...`);
    cluster.fork();
  });
} else {
  startServer();
}
