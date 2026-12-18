export const demoErrorCodes = ['demo/read_only', 'demo/account_unavailable'] as const

export type DemoErrorCode = (typeof demoErrorCodes)[number]
