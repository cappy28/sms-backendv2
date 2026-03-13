const express = require('express');
const cors = require('cors');
const app = express();

app.use(cors());
app.use(express.json());

// Stockage en mémoire (remplacer par une DB pour persister)
let messages = [];

// ─── MACRODROID envoie un SMS reçu ───────────────────────────────────────────
// MacroDroid appellera cette route quand un SMS arrive sur le téléphone
app.post('/webhook/sms', (req, res) => {
  const { from, message, timestamp } = req.body;

  if (!from || !message) {
    return res.status(400).json({ error: 'Champs manquants: from, message' });
  }

  const sms = {
    id: Date.now().toString(),
    from,
    message,
    timestamp: timestamp || new Date().toISOString(),
    direction: 'incoming',
    read: false,
  };

  messages.unshift(sms); // Ajouter en tête de liste
  console.log(`📩 SMS reçu de ${from}: ${message}`);
  res.json({ success: true, id: sms.id });
});

// ─── Frontend récupère tous les messages ─────────────────────────────────────
app.get('/messages', (req, res) => {
  res.json(messages);
});

// ─── Frontend marque un message comme lu ─────────────────────────────────────
app.patch('/messages/:id/read', (req, res) => {
  const msg = messages.find(m => m.id === req.params.id);
  if (!msg) return res.status(404).json({ error: 'Message non trouvé' });
  msg.read = true;
  res.json({ success: true });
});

// ─── Frontend envoie un SMS via MacroDroid ────────────────────────────────────
// Le frontend poste ici → le téléphone poll cette route pour envoyer
let pendingOutgoing = [];

app.post('/send', (req, res) => {
  const { to, message } = req.body;
  if (!to || !message) {
    return res.status(400).json({ error: 'Champs manquants: to, message' });
  }

  const sms = {
    id: Date.now().toString(),
    to,
    message,
    timestamp: new Date().toISOString(),
    direction: 'outgoing',
    status: 'pending',
  };

  pendingOutgoing.push(sms);
  messages.unshift({ ...sms, from: 'Moi', read: true });
  console.log(`📤 SMS à envoyer à ${to}: ${message}`);
  res.json({ success: true, id: sms.id });
});

// ─── MacroDroid poll cette route pour récupérer les SMS à envoyer ─────────────
app.get('/pending', (req, res) => {
  res.json(pendingOutgoing);
  pendingOutgoing = []; // Vider après récupération
});

// ─── MacroDroid confirme l'envoi ──────────────────────────────────────────────
app.post('/confirm/:id', (req, res) => {
  const msg = messages.find(m => m.id === req.params.id);
  if (msg) msg.status = 'sent';
  res.json({ success: true });
});

// ─── Health check ─────────────────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({ status: 'OK', messages: messages.length });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Serveur SMS démarré sur le port ${PORT}`);
});
