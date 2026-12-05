// The study-style quiz and how answers become "The Night Owl Visual Learner 🦉".

export const QUIZ = [
  {
    id: 'time',
    question: 'When does your brain work best?',
    options: [
      { value: 'early', label: 'Early in the morning', title: 'Early Bird', emoji: '🐦' },
      { value: 'day', label: 'In the afternoon', title: 'Daylight', emoji: '☀️' },
      { value: 'night', label: 'Late in the evening', title: 'Night Owl', emoji: '🦉' },
    ],
  },
  {
    id: 'learn',
    question: 'Something new finally makes sense when you…',
    options: [
      { value: 'visual', label: 'See it as a diagram or a chart', title: 'Visual Learner' },
      { value: 'talk', label: 'Hear it explained or talk it through', title: 'Discussion Learner' },
      { value: 'hands', label: 'Try examples until it clicks', title: 'Hands-on Learner' },
      { value: 'read', label: 'Read about it and write notes', title: 'Note-taker' },
    ],
  },
  {
    id: 'social',
    question: 'You revise best…',
    options: [
      { value: 'solo', label: 'On your own, in silence' },
      { value: 'group', label: 'With one or two friends' },
    ],
  },
  {
    id: 'pace',
    question: 'Your ideal study session is…',
    options: [
      { value: 'sprint', label: 'Short bursts with breaks' },
      { value: 'deep', label: 'One long, focused block' },
    ],
  },
];

const pick = (id, value) => QUIZ.find((q) => q.id === id).options.find((o) => o.value === value);

/** Returns cleaned answers, or null if any answer is missing/invalid. */
export function validateAnswers(a) {
  if (!a || typeof a !== 'object') return null;
  const out = {};
  for (const q of QUIZ) {
    if (!q.options.some((o) => o.value === a[q.id])) return null;
    out[q.id] = a[q.id];
  }
  return out;
}

const METHOD = {
  visual: 'redraw the key diagrams from memory, then check them',
  talk: 'explain each topic out loud as if teaching a friend',
  hands: 'redo five past exercises without looking at the answers',
  read: 'turn your notes into a one-page summary',
};

const TIPS = {
  visual: ['Turn each chapter into a mind map with colours per idea.', 'Draw timelines and flowcharts instead of rereading.'],
  talk: ['Record yourself explaining a topic and listen back.', 'Quiz a friend and let them quiz you.'],
  hands: ['Start with an exercise, then read the theory you needed.', 'Keep a list of mistakes and redo those exercises.'],
  read: ['Rewrite notes in your own words, shorter each time.', 'Make question cards from your notes and test yourself.'],
};

export function describeStyle(answers) {
  const time = pick('time', answers.time);
  const learn = pick('learn', answers.learn);
  const solo = answers.social === 'solo';
  const sprint = answers.pace === 'sprint';
  return {
    answers,
    name: `The ${time.title} ${learn.title}`,
    emoji: time.emoji,
    summary: `${solo ? 'Studies best alone' : 'Studies best with a partner'}, ${sprint ? 'in short sprints with breaks' : 'in long, deep sessions'}.`,
    tips: [
      ...TIPS[learn.value],
      sprint ? 'Use 25-minute timers with 5-minute breaks.' : 'Block 75 minutes, phone in another room.',
      time.value === 'night'
        ? 'Put hard subjects first in the evening, before you get tired.'
        : time.value === 'early'
          ? 'Do your hardest subject before school, while it is quiet.'
          : 'Start homework right after a short break when you get home.',
    ],
    method: METHOD[learn.value],
    when: time.value === 'early' ? 'early morning' : time.value === 'night' ? 'late evening' : 'the afternoon',
    session: sprint ? 'Three 25-minute sprints' : 'One 75-minute block',
  };
}
