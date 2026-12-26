import { expect, it, vi } from 'vitest';
import { executionProgressLabel, type ActiveExecutionStep } from '@/services/executions/useExecutionProgress';

vi.mock('@/services/api', () => ({ default: {} }));

it('shows delegation while a nested inference is still running', () => {
  const step: ActiveExecutionStep = {
    executionId: 'root', stepId: 'dispatch', taskType: 'agents.delegate',
    stepKind: 'tool', stepStatus: 'blocked', worker: null, attemptId: null, attemptStatus: null,
  };
  const runtime = { status: 'running', activeSteps: [step, { ...step, taskType: 'assistant-chat' }] };
  expect(executionProgressLabel({ runtime })).toBe('Waiting for delegated analysis…');
  step.stepStatus = 'result_received';
  expect(executionProgressLabel({ runtime })).toBe('Reviewing delegated results…');
});
