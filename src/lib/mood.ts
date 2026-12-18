import type { Mood } from '../types';

export const MOODS: { value: Mood; emoji: string; label: string }[] = [
  { value: 'great', emoji: '😄', label: 'Great' },
  { value: 'good', emoji: '🙂', label: 'Good' },
  { value: 'okay', emoji: '😐', label: 'Okay' },
  { value: 'low', emoji: '😔', label: 'Low' },
  { value: 'sad', emoji: '😢', label: 'Sad' },
];

export const moodEmoji = (m?: Mood) => MOODS.find((x) => x.value === m)?.emoji;

const PROMPTS = [
  'What made you smile today?',
  'What are you grateful for right now?',
  'Which moment from today do you want to keep?',
  'What surprised you today?',
  'Who made your day better?',
  'What did you learn today?',
  'What was the best thing you ate today?',
  'What song was stuck in your head?',
  'What would you tell yourself from this morning?',
  'What are you looking forward to?',
  'Which scene from a film stayed with you lately?',
  'What did you do just for yourself today?',
  'What felt hard today, and how did you get through it?',
  'Describe today in three words.',
  'What small win did you have today?',
  'Where did you feel most at home today?',
  'What made you laugh today?',
  'What would make tomorrow a good day?',
  'Which character would understand your day?',
  'What are you proud of this week?',
  'What did the sky look like today?',
  'What conversation is still on your mind?',
  'What do you want to remember about this season of life?',
  'What was the calmest moment of your day?',
  'What is something kind someone did for you?',
  'What would your perfect evening look like?',
  'Which dream on your vision board felt closer today?',
  'What did you notice that you usually miss?',
  'What are you letting go of?',
  'If today were a film, what would it be called?',
];

/** A gentle question for an empty page. The same date always gets the same one. */
export function promptFor(date: string): string {
  let h = 0;
  for (const c of date) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PROMPTS[h % PROMPTS.length];
}
