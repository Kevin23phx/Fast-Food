import { Router } from 'express';
import * as commandesService from '../services/commandes.js';
import { getNombreTables } from '../services/settings.js';
import { requireCuisine } from '../middleware/auth.js';

export default function createCommandesRouter(io) {
  const router = Router();

  router.post('/commande', (req, res) => {
    const { table, items, mode, client } = req.body || {};

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ erreur: 'Articles requis' });
    }

    // Le client envoie { id, quantite }. On ignore nom/prix envoyés (source de vérité = DB).
    const normalized = items.map((i) => ({
      id: parseInt(i.id, 10),
      quantite: parseInt(i.quantite, 10),
      notes: typeof i.notes === 'string' ? i.notes : null,
    }));

    try {
      let commande;
      if (mode === 'emporter') {
        if (!client || !client.trim()) {
          return res.status(400).json({ erreur: 'Nom requis pour les commandes à emporter' });
        }
        commande = commandesService.create({
          mode: 'emporter',
          client: client.trim().slice(0, 80),
          items: normalized,
        });
      } else {
        const tableNum = parseInt(table, 10);
        if (!table || isNaN(tableNum) || tableNum < 1 || tableNum > getNombreTables()) {
          return res.status(400).json({ erreur: 'Numéro de table invalide' });
        }
        commande = commandesService.create({
          mode: 'sur_place',
          table: tableNum,
          items: normalized,
        });
      }
      // Broadcast uniquement à la cuisine (authentifiée). Le token n'y figure pas.
      const { token: _t, ...publicCommande } = commande;
      io.to('cuisine').emit('nouvelle-commande', publicCommande);
      res.json({ success: true, commande: { id: commande.id, total: commande.total, token: commande.token } });
    } catch (err) {
      res.status(400).json({ erreur: err.message });
    }
  });

  // Suivi client : nécessite le token délivré à la création.
  router.get('/commande/:id', (req, res) => {
    const id = parseInt(req.params.id, 10);
    const token = req.query.t;
    if (!commandesService.verifyOrderToken(id, token)) {
      return res.status(404).json({ erreur: 'Commande introuvable' });
    }
    const c = commandesService.findById(id);
    if (!c) return res.status(404).json({ erreur: 'Commande introuvable' });
    res.json(c);
  });

  // Liste active : dashboard cuisine.
  router.get('/commandes', requireCuisine, (req, res) => {
    res.json(commandesService.listActives());
  });

  router.put('/commande/:id/statut', requireCuisine, (req, res) => {
    const { statut } = req.body || {};
    const id = parseInt(req.params.id, 10);
    try {
      const commande = commandesService.updateStatut(id, statut);
      if (!commande) return res.status(404).json({ erreur: 'Commande introuvable' });
      io.to('cuisine').emit('maj-commande', commande);
      io.to(`order:${id}`).emit('maj-commande', commande);
      res.json({ success: true });
    } catch (err) {
      res.status(400).json({ erreur: err.message });
    }
  });

  return router;
}
