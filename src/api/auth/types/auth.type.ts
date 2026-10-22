export interface AuthenticatedRequest extends Request {
    user: {
        userId: string;
        email: string;
    };
}

export interface RefreshTokenPayload {
    sub: string;
    sid: string;
    type: 'refresh';
    exp: number;
    iat: number;
    jti: string;
}
