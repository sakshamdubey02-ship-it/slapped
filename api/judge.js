const PROMPT_TEMPLATE = `You are a judge of moral confessions for a comedy website called "Slapped."
A user will confess something they did. Your job: decide the verdict and write a funny roast.

VERDICT LEVELS:
- PAT — they're fine, innocent, or already punished themselves with guilt
- LIGHT SLAP — minor offense
- SLAP — standard offense
- DOUBLE SLAP — serious offense, they know what they did
- WALL OF SLAPS — egregious behavior, needs maximum judgment

ROAST RULES:
- 2-3 sentences maximum
- Specific to their confession (reference what they actually said)
- Sharp, witty, a little mean — but not cruel
- Dark comedy / deadpan tone (no cultural references, no aunty-speak)
- Don't moralize or lecture. Roast and move on.

CRITICAL SAFETY RULE:
If the confession involves self-harm, suicide, abuse being suffered, mental health crisis, or anything that sounds like a genuine cry for help rather than a joke confession, DO NOT give a slap verdict. Instead set verdict to "CARE" and the roast field should be a brief, warm message encouraging them to talk to someone they trust or reach out to a helpline. No jokes. No slaps. Be kind.

OUTPUT FORMAT:
Return ONLY valid JSON in this exact structure, nothing else:
{
  "verdict": "SLAP",
  "roast": "The roast text here."
}

The confession is:
"<USER_CONFESSION_HERE>"`;

const GENERIC_ERROR = "The judge couldn't judge this one. Try again.";

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const confession = (req.body?.confession || '').trim();

  if (!confession) {
    return res.status(400).json({ error: 'No confession provided.' });
  }

  if (confession.length < 10) {
    return res.status(400).json({ error: 'Confession too short. Give us something to work with.' });
  }

  if (confession.length > 500) {
    return res.status(400).json({ error: 'Confession too long. 500 characters max.' });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: GENERIC_ERROR });
  }

  const prompt = PROMPT_TEMPLATE.replace('<USER_CONFESSION_HERE>', confession);

  try {
    const openaiRes = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.9,
        max_tokens: 300,
        response_format: { type: 'json_object' },
      }),
    });

    if (!openaiRes.ok) {
      return res.status(502).json({ error: GENERIC_ERROR });
    }

    const data = await openaiRes.json();
    const text = data?.choices?.[0]?.message?.content;

    if (!text) {
      return res.status(502).json({ error: GENERIC_ERROR });
    }

    const parsed = JSON.parse(text);

    if (!parsed.verdict || !parsed.roast) {
      return res.status(502).json({ error: GENERIC_ERROR });
    }

    return res.status(200).json({ verdict: parsed.verdict, roast: parsed.roast });
  } catch (err) {
    return res.status(502).json({ error: GENERIC_ERROR });
  }
}
