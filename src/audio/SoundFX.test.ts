import { describe, expect, it } from 'vitest';
import { FEEL } from '../config';
import { MutePref } from '../services/mutePref';
import { SoundFX, type MusicPlayer } from './SoundFX';

class FakeStorage {
  private readonly map = new Map<string, string>();
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, value);
  }
}

class FakeMusic implements MusicPlayer {
  loop = false;
  volume = 1;
  muted = false;
  paused = true;
  playCalls = 0;
  pauseCalls = 0;
  constructor(public readonly src: string) {}
  play() {
    this.playCalls += 1;
    this.paused = false;
    return Promise.resolve();
  }
  pause() {
    this.pauseCalls += 1;
    this.paused = true;
  }
}

describe('SoundFX background music', () => {
  it('starts looping Morning_in_the_Valley.mp3 on unlock at configured volume', () => {
    const created: FakeMusic[] = [];
    const sfx = new SoundFX(new MutePref(new FakeStorage()), (src) => {
      const m = new FakeMusic(src);
      created.push(m);
      return m;
    });

    sfx.unlock();

    expect(created).toHaveLength(1);
    expect(created[0].src).toContain('Morning_in_the_Valley');
    expect(created[0].loop).toBe(true);
    expect(created[0].volume).toBeCloseTo(FEEL.sound.music, 5);
    expect(created[0].paused).toBe(false);
    expect(sfx.musicPlaying).toBe(true);
  });

  it('pauses music when muted and resumes when unmuted', () => {
    let music: FakeMusic | null = null;
    const sfx = new SoundFX(new MutePref(new FakeStorage()), (src) => {
      music = new FakeMusic(src);
      return music;
    });

    sfx.unlock();
    expect(sfx.musicPlaying).toBe(true);

    expect(sfx.toggleMute()).toBe(true);
    expect(music!.muted).toBe(true);
    expect(music!.paused).toBe(true);
    expect(sfx.musicPlaying).toBe(false);

    expect(sfx.toggleMute()).toBe(false);
    expect(music!.muted).toBe(false);
    expect(music!.paused).toBe(false);
    expect(sfx.musicPlaying).toBe(true);
  });

  it('ducks music volume while paused and restores it when resumed', () => {
    let music: FakeMusic | null = null;
    const sfx = new SoundFX(new MutePref(new FakeStorage()), (src) => {
      music = new FakeMusic(src);
      return music;
    });

    sfx.unlock();
    sfx.setMusicDucked(true);
    expect(music!.volume).toBeCloseTo(FEEL.sound.music * FEEL.sound.musicPausedScale, 5);

    sfx.setMusicDucked(false);
    expect(music!.volume).toBeCloseTo(FEEL.sound.music, 5);
  });

  it('stays silent when music is disabled (e.g. read-only leaderboard)', () => {
    const created: FakeMusic[] = [];
    const sfx = new SoundFX(new MutePref(new FakeStorage()), (src) => {
      const m = new FakeMusic(src);
      created.push(m);
      return m;
    });

    sfx.setMusicEnabled(false);
    sfx.unlock();
    expect(created).toHaveLength(0);
    expect(sfx.musicPlaying).toBe(false);
  });
});
