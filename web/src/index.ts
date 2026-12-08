// Public entry of the handover build (dist-lib/shape-ema.js).
// See docs/INTEGRATION.md for how EmPOWER connects it to their platform.
export { mountShapeEma } from './mount';
export { ShapeEmaApp } from './App';
export type { ShapeEmaProps } from './App';
export type { EmaApi, ReminderChannel } from './data/contracts';
export { AppError } from './domain/models';
export type * from './domain/models';
export {
  createWebPushReminders,
  webPushSupported,
} from './data/webPushReminders';
export type { WebPushOptions } from './data/webPushReminders';
export { createExampleHttpApi } from './data/examples/exampleHttpApi';
export { createConfigApi } from './data/configApi';
export type { TestConfig } from './data/testConfig';
export {
  checkParticipant,
  checkStudy,
  checkQuestionnaire,
  checkReceipt,
  decode,
} from './data/decoders';
export { validateData } from './data/validateData';
