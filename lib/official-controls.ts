type OfficialControls = {
  play: () => void;
  pause: () => void;
  seek: (seconds: number) => void;
};

let controls: OfficialControls | null = null;

export function setOfficialControls(next: OfficialControls | null) {
  controls = next;
}

export function officialPlay() {
  controls?.play();
}

export function officialPause() {
  controls?.pause();
}

export function officialSeek(seconds: number) {
  controls?.seek(seconds);
}
