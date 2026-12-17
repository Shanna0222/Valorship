/* Animated PE movement demos (Shanna, Dec 16): the teacher SHOWS each move.
   This module maps a taught move-card label to an animated figure kind and
   gives it simple step cues. No external video — the demo is inline SVG. */

export type MovementKind =
  | 'jumpingJack'
  | 'squat'
  | 'march'
  | 'highKnees'
  | 'hop'
  | 'jump'
  | 'skip'
  | 'gallop'
  | 'balance'
  | 'stretch'
  | 'toeTouch'
  | 'armCircles'
  | 'pushUp'
  | 'plank'
  | 'lunge'
  | 'throwCatch'
  | 'kick'
  | 'dribble'
  | 'dance'
  | 'breathing'
  | 'run'
  | 'mountainClimber'
  | 'shuffle'
  | 'hinge'
  | 'burpee'
  | 'crunch'
  | 'mobility'
  | 'rest'
  | 'generic';

export interface MovementStep {
  icon: string;
  label: string;
  note: string;
  /** Animated demo kind; inferred from the label when absent (old saves). */
  move?: MovementKind;
  /** How many / how long, e.g. "10 jumping jacks" or "hold 30 seconds". */
  count?: string;
  /** Simple numbered cues shown under the demo. */
  cues?: string[];
}

const CUES: Record<MovementKind, string[]> = {
  jumpingJack: ['Feet together, arms down', 'Jump feet out, arms up high', 'Jump back in — land soft'],
  squat: ['Feet apart, chest up', 'Sit back like a chair', 'Stand up tall and squeeze'],
  march: ['Stand tall', 'Lift one knee, swing the other arm', 'Switch sides — keep marching'],
  highKnees: ['Stand tall, arms ready', 'Drive one knee up high', 'Switch fast — light feet'],
  hop: ['Stand on one foot, arms out', 'Hop up and land on the same foot', 'Land soft, then switch feet'],
  jump: ['Bend your knees, arms back', 'Jump up tall', 'Land soft like a cat'],
  skip: ['Step on one foot', 'Hop on that same foot', 'Step-hop, step-hop, switch feet'],
  gallop: ['One foot stays in front', 'Step together, step together', 'Same foot first, like a horse'],
  balance: ['Stand tall, pick one spot to look at', 'Lift one foot, arms out like wings', 'Hold still and breathe'],
  stretch: ['Stand tall, feet apart', 'Reach up high like picking apples', 'Hold, breathe, no bouncing'],
  toeTouch: ['Stand tall, knees soft', 'Bend slow and reach to your toes', 'Hold, then roll back up'],
  armCircles: ['Arms out wide like wings', 'Make big slow circles', 'Switch direction halfway'],
  pushUp: ['Hands under shoulders, body straight', 'Bend elbows, lower with control', 'Push the floor away to come up'],
  plank: ['Forearms down, body straight like a board', 'Tight tummy, hips level', 'Breathe slow and hold'],
  lunge: ['Take a big step forward', 'Bend both knees, chest up', 'Push through the front foot to stand'],
  throwCatch: ['Look at your target', 'Step and throw gently', 'Hands up, eyes on the ball — catch'],
  kick: ['Look at the target', 'Swing your leg, tap with the inside of your foot', 'Follow through toward the target'],
  dribble: ['Ball in front of you', 'Tap, tap, tap with small touches', 'Keep it close as you move'],
  dance: ['Clear a safe space', 'Move with the music — step, spin, clap', 'Freeze when the music stops'],
  breathing: ['Stand or sit tall', 'Breathe in slow — smell the flower', 'Breathe out slow — blow out the candle'],
  run: ['Tall body, eyes ahead', 'Arms swing, light quick feet', 'Walk to rest, then go again'],
  mountainClimber: ['Start in a plank, hips level', 'Drive one knee to your chest', 'Switch legs, keep hips down'],
  shuffle: ['Stay low, knees bent', 'Shuffle sideways, feet apart', 'Do not cross your feet'],
  hinge: ['Feet apart, soft knees', 'Push hips back, flat back', 'Stand tall and squeeze'],
  burpee: ['Hands down, step or jump feet back', 'Chest down, then feet back in', 'Stand tall — jump or reach up'],
  crunch: ['Lie back, knees bent', 'Curl up slow, breathe out', 'Lower back down with control'],
  mobility: ['Move slow and gentle', 'Reach, rotate, breathe out', 'Never force — no pain'],
  rest: ['Stop and breathe slow', 'Sip some water', 'Shake it out, then go again'],
  generic: ['Watch the example first', 'Copy the move slow and steady', 'Rest, breathe, repeat'],
};

const DEFAULT_COUNT: Partial<Record<MovementKind, string>> = {
  jumpingJack: '10 jumping jacks',
  squat: '8 slow squats',
  march: 'March for 1 minute',
  highKnees: '30 seconds',
  hop: '5 hops on each foot',
  jump: '8 soft jumps',
  skip: 'Skip across and back',
  gallop: 'Gallop across and back',
  balance: 'Hold for 10 counts',
  stretch: 'Hold for 10 counts',
  toeTouch: 'Hold for 5 counts',
  armCircles: '5 circles each way',
  pushUp: '8–12 push-ups',
  plank: 'Hold 30 seconds',
  lunge: '8 lunges each leg',
  throwCatch: '5 throws and catches',
  kick: '5 kicks to a target',
  dribble: '1 minute of taps',
  dance: 'One whole song',
  breathing: '5 slow breaths',
  run: 'Run a little, walk a little',
  mountainClimber: '30 seconds',
  shuffle: '20 seconds each way',
  hinge: '12 slow reps',
  burpee: '8 steady reps',
  crunch: '12 slow reps',
  mobility: '8 slow rounds',
  rest: 'Rest 30 counts',
};

export function movementCues(kind: MovementKind): string[] {
  return CUES[kind];
}

export function movementCount(kind: MovementKind, note?: string): string {
  // Prefer the count the lesson itself taught (the move-card note).
  if (note && /\d|minute|second|song|lap|round|set|rep|count/i.test(note)) return note;
  return DEFAULT_COUNT[kind] ?? 'Move, rest, repeat';
}

/** Map a taught move label (+ its note) to the closest animated demo. */
export function inferMovementKind(label: string, note = ''): MovementKind {
  const t = `${label} ${note}`.toLowerCase();
  const has = (...words: string[]) => words.some((w) => t.includes(w));

  if (has('jumping jack')) return 'jumpingJack';
  if (has('warm up', 'warm-up', 'dynamic warm')) return 'march';
  if (has('pass', 'team', 'play fair', 'take turns')) return 'throwCatch';
  if (has('stop the ball', 'inside of your foot', 'aim')) return 'kick';
  if (has('sets and reps', 'spotter')) return 'pushUp';
  if (has('progressive overload', 'form first', 'strength for life', 'weekly split')) return 'squat';
  if (has('150 minutes', 'track it', 'habit stacking', 'write it down', 'weekly build')) return 'run';
  if (has('mountain climber')) return 'mountainClimber';
  if (has('burpee')) return 'burpee';
  if (has('side plank', 'plank')) return 'plank';
  if (has('push-up', 'push up', 'pushup')) return 'pushUp';
  if (has('lunge')) return 'lunge';
  if (has('squat')) return 'squat';
  if (has('hinge', 'deadlift')) return 'hinge';
  if (has('crunch', 'sit-up', 'sit up', 'dead bug', 'core work', 'bicycle')) return 'crunch';
  if (has('high knees')) return 'highKnees';
  if (has('march')) return 'march';
  if (has('gallop')) return 'gallop';
  if (has('skip')) return 'skip';
  if (has('hop')) return 'hop';
  if (has('shuffle', 'lateral', 'agility', 'change direction', 'footwork')) return 'shuffle';
  if (has('jump', 'land soft', 'stick')) return 'jump';
  if (has('dribble')) return 'dribble';
  if (has('kick', 'goal')) return 'kick';
  if (has('throw', 'catch', 'pass', 'ball', 'team', 'play fair')) return 'throwCatch';
  if (has('dance', 'freeze', 'music', 'take up space')) return 'dance';
  if (has('breathe', 'breathing', 'cool down', 'cool-down', 'heart beat')) return 'breathing';
  if (has('balance', 'tree pose', 'star pose', 'arms out', 'walk the line', 'look at one spot')) return 'balance';
  if (has('arm circle')) return 'armCircles';
  if (has('touch your toes', 'toe', 'hamstring')) return 'toeTouch';
  if (has('cat-cow', 'mobility', 'hip', 'thoracic', '90/90', 'deep squat hold', 'shoulder stretch')) return 'mobility';
  if (has('stretch', 'reach', 'yoga', 'pose')) return 'stretch';
  if (label.trim().toLowerCase() === 'pace') return 'run';
  if (has('run', 'lap', 'pace yourself', 'interval', 'cardio', 'sprint', 'stride', 'walk break', 'walk to rest')) return 'run';
  if (has('rest', 'water', 'sleep', 'recovery', 'drink', 'stop if', 'pain', 'concussion', 'listen')) return 'rest';
  if (has('walk')) return 'march';
  return 'generic';
}

export function movementStep(icon: string, label: string, note: string): MovementStep {
  const move = inferMovementKind(label, note);
  return { icon, label, note, move, count: movementCount(move, note), cues: movementCues(move) };
}
