import express from 'express';
import { analyzeSymbol } from './minerviniScanner.js';

const app = express();
app.use(express.json());

app.post('/scan', async (req, res) => {
  try {
    const { symbols } = req.body;
    if (!Array.isArray(symbols) || symbols.length === 0) {
      return res.status(400).json({ error: 'symbols array required' });
    }

    const results = [];
    for (const sym of symbols) {
      try {
        const analysis = await analyzeSymbol(sym);
        if (analysis) results.push(analysis);
      } catch (e) {
        console.error('Error for', sym, e.message);
      }
    }

    res.json({ candidates: results });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'server error' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log('Minervini scanner running on port', PORT);
});
