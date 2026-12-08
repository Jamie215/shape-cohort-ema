// Development preview: mounts the app the same way EmPOWER will, but with the
// config-backed adapter and a fictional test configuration from dev-config/.
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import './demo.css';
import { mountShapeEma } from '../src/mount';
import { createConfigApi } from '../src/data/configApi';
import { TestConfig } from '../src/data/testConfig';

const files = import.meta.glob<TestConfig>('../dev-config/*.json', {
  eager: true,
  import: 'default',
});
const configs = Object.fromEntries(
  Object.entries(files)
    .filter(([, config]) => 'burst' in config)
    .map(([path, config]) => [path.replace(/^.*\/|\.json$/g, ''), config]),
);

const params = new URLSearchParams(location.search);
const name = params.get('config') ?? 'questionnaire-open';
const config = configs[name] ?? configs['questionnaire-open']!;
// ?now=2026-10-06T13:30 freezes the clock, e.g. for screenshots.
const fixed = params.get('now');
const now = fixed ? () => new Date(fixed) : undefined;

const api = createConfigApi(config, {
  now,
  storage: sessionStorage,
  storageKey: `shape-ema.test.${name}`,
});

const picker = document.getElementById('demo-config') as HTMLSelectElement;
for (const key of Object.keys(configs)) {
  const option = new Option(key, key, false, key === name);
  option.title = configs[key]!.description ?? '';
  picker.add(option);
}
picker.addEventListener('change', () => {
  params.set('config', picker.value);
  location.search = params.toString();
});
document.getElementById('demo-reset')!.addEventListener('click', () => {
  api.reset();
  location.reload();
});

mountShapeEma(document.getElementById('ema')!, {
  api,
  demo: true,
  studyVideoUrl: './study-placeholder.mp4',
  profileUrl: 'https://www.empowerhealthresearch.ca',
  onSessionExpired: () =>
    console.info('Host would send the participant to sign in.'),
});
