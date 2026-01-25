declare module 'jsonwebtoken' {
  interface SignOptions {
    expiresIn?: string | number;
    issuer?: string;
    audience?: string | string[];
  }

  export function sign(payload: any, secretOrPrivateKey: string, options?: SignOptions): string;
  export function verify(token: string, secretOrPublicKey: string): any;

  const jwt: {
    sign: typeof sign;
    verify: typeof verify;
  };

  export default jwt;
}
