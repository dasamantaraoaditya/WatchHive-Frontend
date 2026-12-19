import { describe, it, expect } from 'vitest';
import { formatUserFriendlyError } from './errorHandler';

describe('formatUserFriendlyError cold-start & technical error masking', () => {
    it('converts Axios timeout errors into a friendly waking-up message', () => {
        const msg = formatUserFriendlyError({ message: 'timeout of 20000ms exceeded' });
        expect(msg).not.toContain('20000ms');
        expect(msg.toLowerCase()).toContain('waking up');
    });

    it('masks runtime TypeError / subtype / property read errors cleanly', () => {
        const msg = formatUserFriendlyError({
            message: "TypeError: Cannot read properties of undefined (reading 'id')",
        });
        expect(msg).not.toContain('TypeError');
        expect(msg).not.toContain('undefined');
        expect(msg).toContain('Something went wrong');
    });

    it('masks raw subtype cast messages cleanly', () => {
        const msg = formatUserFriendlyError({
            message: "type 'String' is not a subtype of type 'int' of 'index'",
        });
        expect(msg).not.toContain('subtype');
        expect(msg).not.toContain('index');
    });
});
