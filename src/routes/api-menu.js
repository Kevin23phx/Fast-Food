import { Router } from 'express';
import { getMenu } from '../services/menu.js';

const router = Router();

router.get('/menu', (req, res) => {
  res.json(getMenu());
});

export default router;
