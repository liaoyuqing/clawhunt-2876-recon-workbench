import { describe, expect, it } from 'vitest';
import { actionAvailability } from '../src/lib/flowActions';

describe('actionAvailability：四种状态的操作矩阵', () => {
  it('未匹配流水可手动核销、可忽略，不可撤销', () => {
    const actions = actionAvailability('unmatched', false, null);
    expect(actions.manualSplit).toBe(true);
    expect(actions.ignore).toBe(true);
    expect(actions.confirmSuggestion).toBe(false);
    expect(actions.revoke).toBe(false);
    expect(actions.revokeHint).toBe('仅已核销流水可撤销');
  });

  it('有建议流水可确认建议，也可手动拆分', () => {
    const actions = actionAvailability('suggested', false, null);
    expect(actions.confirmSuggestion).toBe(true);
    expect(actions.manualSplit).toBe(true);
  });

  it('已核销流水只有 can_revoke 为真才允许撤销，并透出拦截原因', () => {
    expect(actionAvailability('matched', true, null).revoke).toBe(true);
    const blocked = actionAvailability('matched', false, '分期已开票，不可撤销');
    expect(blocked.revoke).toBe(false);
    expect(blocked.revokeHint).toBe('分期已开票，不可撤销');
    expect(blocked.ignore).toBe(false);
  });

  it('已忽略流水不能再次忽略或核销', () => {
    const actions = actionAvailability('ignored', false, null);
    expect(actions.ignore).toBe(false);
    expect(actions.manualSplit).toBe(false);
    expect(actions.confirmSuggestion).toBe(false);
  });
});
