/**
 * Studdy's personality. Everything here is local: no AI calls, so it costs nothing and works offline.
 * - checks in every 5–10 minutes (fact, quiz, reminder or progress)
 * - reacts when a new app or site opens
 * - asks a question when the computer goes idle, and welcomes the kid back
 * - nudges with a sound after N minutes without study
 */

const pick = (a) => a[Math.floor(Math.random() * a.length)];

const FACTS = [
  "Fun fact: honey never spoils. Archaeologists found 3,000-year-old honey that was still fine! 🍯",
  "Fun fact: light from the Sun takes about 8 minutes 20 seconds to reach Earth. ☀️",
  "Fun fact: an octopus has three hearts and blue blood. 🐙",
  "Fun fact: Aryabhata worked out that the Earth spins on its axis, around 1,500 years ago. 🌍",
  "Fun fact: your brain uses about 20% of your body's energy. Feed it with sleep and water! 🧠",
  "Fun fact: bananas are slightly radioactive, thanks to potassium-40. 🍌",
  "Fun fact: a day on Venus is longer than a year on Venus. 🪐",
  "Fun fact: the number zero as we use it was developed in India. 0️⃣",
  "Fun fact: sound travels about 4 times faster in water than in air. 🌊",
  "Fun fact: diamonds and the graphite in your pencil are both pure carbon. ✏️💎",
  "Fun fact: the Eiffel Tower grows about 15 cm taller in summer because metal expands with heat. 🗼",
  "Fun fact: a group of flamingos is called a flamboyance. 🦩",
];

const QUIZ = [
  { q: "Quick quiz! What is the SI unit of force?", options: ["Joule", "Newton", "Pascal"], answer: 1, explain: "Newton: 1 N = 1 kg·m/s²." },
  { q: "Quick quiz! Which gas do plants take in for photosynthesis?", options: ["Oxygen", "Nitrogen", "Carbon dioxide"], answer: 2, explain: "CO₂ goes in, O₂ comes out." },
  { q: "Quick quiz! What is 15% of 200?", options: ["30", "25", "15"], answer: 0, explain: "0.15 × 200 = 30." },
  { q: "Quick quiz! The pH of pure water at 25°C is…", options: ["0", "7", "14"], answer: 1, explain: "7 is neutral." },
  { q: "Quick quiz! What is the derivative of x²?", options: ["2x", "x", "x³/3"], answer: 0, explain: "d/dx (x²) = 2x." },
  { q: "Quick quiz! Who proposed the laws of motion?", options: ["Einstein", "Newton", "Galileo"], answer: 1, explain: "Isaac Newton, in 1687." },
  { q: "Quick quiz! Which organelle is the powerhouse of the cell?", options: ["Nucleus", "Ribosome", "Mitochondria"], answer: 2, explain: "Mitochondria make ATP." },
  { q: "Quick quiz! Atomic number of carbon?", options: ["6", "12", "8"], answer: 0, explain: "6 protons. 12 is its mass number." },
  { q: "Quick quiz! sin 30° equals…", options: ["1", "1/2", "√3/2"], answer: 1, explain: "sin 30° = 1/2." },
  { q: "Quick quiz! Speed of light in vacuum is about…", options: ["3 × 10⁸ m/s", "3 × 10⁶ m/s", "340 m/s"], answer: 0, explain: "340 m/s is sound in air." },
  { q: "Quick quiz! Which is a noble gas?", options: ["Chlorine", "Argon", "Sodium"], answer: 1, explain: "Argon has a full outer shell." },
  { q: "Quick quiz! What is the sum of angles in a triangle?", options: ["90°", "360°", "180°"], answer: 2, explain: "Always 180° on a flat surface." },
  { q: "Riddle! What has keys but can't open locks?", options: ["A map", "A piano", "A door"], answer: 1, explain: "A piano 🎹 (your keyboard too!)" },
  { q: "Riddle! The more you take, the more you leave behind. What am I?", options: ["Footsteps", "Time", "Money"], answer: 0, explain: "Footsteps 👣" },
];

const CS_QUIZ = [
  { q: "Quick quiz! Time complexity of binary search?", options: ["O(n)", "O(log n)", "O(n log n)"], answer: 1, explain: "It halves the range every step." },
  { q: "Quick quiz! Which data structure works LIFO?", options: ["Queue", "Stack", "Heap"], answer: 1, explain: "Last in, first out: a stack." },
  { q: "Quick quiz! Which SQL keyword removes duplicate rows?", options: ["UNIQUE", "DISTINCT", "GROUP"], answer: 1, explain: "SELECT DISTINCT …" },
  { q: "Quick quiz! Which OSI layer does IP work at?", options: ["Transport", "Network", "Data link"], answer: 1, explain: "IP is layer 3, the network layer." },
  { q: "Quick quiz! Average time to look up a key in a hash table?", options: ["O(1)", "O(log n)", "O(n)"], answer: 0, explain: "Constant on average; O(n) in the worst case." },
  { q: "Quick quiz! Which is NOT an OOP pillar?", options: ["Encapsulation", "Compilation", "Polymorphism"], answer: 1, explain: "The pillars: encapsulation, abstraction, inheritance, polymorphism." },
  { q: "Quick quiz! A deadlock needs which of these?", options: ["Circular wait", "Paging", "Caching"], answer: 0, explain: "Plus mutual exclusion, hold and wait, no preemption." },
  { q: "Quick quiz! Worst case of quicksort?", options: ["O(n log n)", "O(n²)", "O(n)"], answer: 1, explain: "When pivots keep landing at the ends." },
  { q: "Quick quiz! Which normal form removes partial dependencies?", options: ["1NF", "2NF", "3NF"], answer: 1, explain: "2NF: no non-key column depends on part of a key." },
  { q: "Quick quiz! In Python, len([1, [2, 3], 4]) is…", options: ["3", "4", "2"], answer: 0, explain: "The inner list counts as one item." },
  { q: "Quick quiz! Which protocol gives reliable, ordered delivery?", options: ["UDP", "TCP", "ICMP"], answer: 1, explain: "TCP has acks and retransmission." },
  { q: "Quick quiz! Dijkstra's algorithm fails with…", options: ["Negative edge weights", "Cycles", "Large graphs"], answer: 0, explain: "Use Bellman-Ford for those." },
];

const COMMERCE_QUIZ = [
  { q: "Quick quiz! Assets = Liabilities + …?", options: ["Revenue", "Capital", "Expenses"], answer: 1, explain: "The accounting equation." },
  { q: "Quick quiz! GST in India stands for…", options: ["Goods and Services Tax", "General Sales Tax", "Gross State Tax"], answer: 0, explain: "Introduced in 2017." },
  { q: "Quick quiz! Demand usually falls when price…", options: ["Falls", "Rises", "Stays the same"], answer: 1, explain: "The law of demand." },
  { q: "Quick quiz! Depreciation is recorded on…", options: ["Fixed assets", "Cash", "Creditors"], answer: 0, explain: "Assets lose value over time." },
];

const RIDDLES = QUIZ.filter((q) => q.q.startsWith("Riddle"));
const TRACKS = { cs: [...CS_QUIZ, ...RIDDLES], commerce: [...COMMERCE_QUIZ, ...RIDDLES], school: QUIZ };
const COURSE_TRACK = { school: "school", jee: "school", neet: "school", btech: "cs", bca: "cs", mca: "cs", msc: "cs", bsc: "cs", commerce: "commerce", other: "school" };

const STUDY_CHEERS = [
  "You're doing great! Keep that focus going 💪",
  "Brain gains loading… 🧠✨",
  "Quick tip: say the main idea out loud. It sticks better!",
  "Sip some water? Hydrated brains think faster 💧",
  "Stretch your shoulders for 5 seconds… ahh, better 🙆",
  "I'm proud of you. Seriously. 🥹",
  "Tiny steps every day = big results. You've got this!",
];

const NEW_STUDY = ["Ooh, {x}! Let's learn something cool 📚", "{x} time! I'll count every second ⏱️", "Yay, {x}! Let's lock in 🔒"];
const NEW_OTHER = ["What's {x}? 👀 Is it for homework?", "Hmm, {x}… don't forget your study plan! 😄", "Peeking at {x}? I'm watching… in a cute way 👀"];
const IDLE_ASK = ["Psst… are you still there? 👀", "Hellooo? It's quiet here… 🦗", "I got lonely! Come back? 🥺"];
const WELCOME = ["Welcome back! Ready for a 25-minute focus sprint? 💪", "Yay, you're back! Let's do a little more studying 📚", "There you are! Shall we open your notes? 😊"];
const NUDGE = [
  "It's been {m} minutes without studying. Shall we open your notes? 📖",
  "Hey! {m} minutes and no studying yet. Just 25 minutes? I'll cheer you on 📣",
  "Study break is over! {m} minutes already 😅 Let's go!",
];

export class Buddy {
  constructor({ tracker, getConfig, aiCheckin }) {
    this.tracker = tracker;
    this.getConfig = getConfig;
    this.aiCheckin = aiCheckin;
    this.aiBusy = false;
    this.recent = [];
    this.nextCheckIn = Date.now() + this.gap();
    this.lastNudge = 0;
    this.lastReaction = 0;
    this.seen = new Map(); // context -> last seen time
    this.lastCtxKey = null;
    this.lastStudyAt = Date.now();
    this.prevState = null;
    this.idleAskedAt = 0;
  }

  fun() {
    return { sounds: true, chatty: true, nudgeMin: 30, ...(this.getConfig()?.settings?.fun ?? {}) };
  }

  /** Quiz questions that match what the student studies. */
  quiz() {
    const course = this.getConfig()?.student?.course ?? "school";
    return pick(TRACKS[COURSE_TRACK[course] ?? "school"]);
  }

  gap() {
    return (5 + Math.random() * 5) * 60_000;
  }

  say(text, mood, sound, extra = {}) {
    this.recent.push(text);
    if (this.recent.length > 8) this.recent.shift();
    this.tracker.say(text, mood, { sound, ...extra });
  }

  business() {
    return this.getConfig()?.account === "business";
  }

  /** Ask the server for a fresh, goal-aware line; use the built-in one if AI is off or slow. */
  checkIn(fallback) {
    if (!this.aiCheckin || this.aiBusy || Math.random() > 0.6) return fallback();
    this.aiBusy = true;
    this.aiCheckin(this.recent.slice(-5))
      .then((line) => (line ? this.say(line, "happy", "chirp", { ai: true }) : fallback()))
      .catch(() => fallback())
      .finally(() => {
        this.aiBusy = false;
      });
  }

  tick() {
    const s = this.tracker.snapshot();
    const now = Date.now();
    const f = this.fun();
    if (!this.getConfig() || s.state === "paused") {
      this.prevState = s.state;
      return;
    }
    if (s.state === "study") this.lastStudyAt = now;

    // Going idle / coming back
    if (s.state === "idle" && this.prevState && this.prevState !== "idle" && now - this.idleAskedAt > 10 * 60_000 && !this.business()) {
      this.idleAskedAt = now;
      const q = this.quiz();
      this.say(`${pick(IDLE_ASK)} ${q.q}`, "idle", "ping", { quiz: q });
    } else if (this.prevState === "idle" && s.state !== "idle" && s.state !== "study") {
      this.say(pick(WELCOME), "happy", "pop");
    }

    // New app or site in front
    const key = s.state === "idle" ? null : `${s.app}|${s.label}`;
    if (key && key !== this.lastCtxKey) {
      this.lastCtxKey = key;
      const seenAt = this.seen.get(key) ?? 0;
      this.seen.set(key, now);
      if (f.chatty && now - seenAt > 10 * 60_000 && now - this.lastReaction > 45_000 && s.state !== "distraction") {
        this.lastReaction = now;
        if (s.state === "study" && !s.session) this.say(pick(NEW_STUDY).replace("{x}", s.label ?? "this"), "happy", "pop");
        else if (s.state === "neutral" && s.app) this.say(pick(NEW_OTHER).replace("{x}", s.app), "neutral", null);
      }
    }

    // No study for too long (only while someone is actually using the computer)
    const quietFor = (now - this.lastStudyAt) / 60_000;
    if (s.state !== "study" && s.state !== "idle" && quietFor >= f.nudgeMin && now - this.lastNudge >= f.nudgeMin * 60_000) {
      this.lastNudge = now;
      this.say(pick(NUDGE).replace("{m}", String(Math.round(quietFor))), "distraction", "nudge");
    }

    // Regular check-in every 5–10 minutes
    if (f.chatty && now >= this.nextCheckIn) {
      this.nextCheckIn = now + this.gap();
      const n = s.session?.next;
      if (s.state === "study" && n && n.inSec < 15 * 60 && Math.random() < 0.6) {
        this.say(`Only ${Math.ceil(n.inSec / 60)} more minutes for ${n.emoji} ${n.name}! Beep boop, keep going!`, "happy", "chirp");
      } else if (s.state !== "idle") {
        this.checkIn(() => {
          if (s.state === "study") this.say(pick(STUDY_CHEERS), "happy", "chirp");
          else if (!this.business() && Math.random() < 0.55) {
            const q = this.quiz();
            this.say(q.q, "happy", "chirp", { quiz: q });
          } else if (!this.business()) this.say(pick(FACTS), "happy", "chirp");
        });
      }
    }
    this.prevState = s.state;
  }

  /** Clicked Studdy: a little reaction. */
  boop() {
    const lines = ["Beep boop! That tickles 😆", "Boop! 👉🤖", "Hi hi! Ask me anything 💬", "I'm Studdy, your little study robot! 🤖", "Wheee! *whirr* 🎈", "Systems happy! Shall we study together? 📚"];
    this.say(pick(lines), "happy", "giggle", { local: true });
  }
}
