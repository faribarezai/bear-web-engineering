import { createHash } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';

export function computeETag(payload: string): string {
    const hash = createHash('sha256').update(payload).digest('base64url');
    return `"${hash}"`;
}

function matchesIfNoneMatch(
    ifNoneMatchHeader: string | undefined,
    currentETag: string
): boolean {
    if (ifNoneMatchHeader === undefined || ifNoneMatchHeader.trim().length === 0) {
        return false;
    }

    const trimmed = ifNoneMatchHeader.trim();
    if (trimmed === '*') {
        return true;
    }

    const normalizedCurrent = currentETag.replace(/^W\//, '');
    const candidates = trimmed.split(',').map((tag) => tag.trim());

    return candidates.some(
        (candidate) => candidate.replace(/^W\//, '') === normalizedCurrent
    );
}

/**
 * Sendet eine JSON-Response mit Cache-Control, ETag und 304-Handling bei If-None-Match.
 */
export async function sendWithETag<T>(
    request: FastifyRequest,
    reply: FastifyReply,
    data: T,
    cacheControl: string
): Promise<T | null> {
    const serialized = JSON.stringify(data);
    const etag = computeETag(serialized);

    void reply.header('Cache-Control', cacheControl);
    void reply.header('ETag', etag);

    const ifNoneMatch = request.headers['if-none-match'];
    if (matchesIfNoneMatch(ifNoneMatch, etag)) {
        await reply.code(304).send(null);
        return null;
    }

    return data;
}