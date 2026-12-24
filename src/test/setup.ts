import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import { db } from '../db/database';

afterEach(async () => {
  cleanup();
  await Promise.all([
    db.attachments.clear(),
    db.entries.clear(),
    db.tasks.clear(),
    db.milestones.clear(),
    db.aiInsights.clear(),
    db.projects.clear(),
  ]);
  localStorage.clear();
});
