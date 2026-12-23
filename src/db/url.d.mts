type Env = Record<string, string | undefined>;
export function ownUrl(env?: Env, direct?: boolean): string | undefined;
export function sharedUrl(env?: Env, direct?: boolean): string | undefined;
