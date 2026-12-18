import { type ErrorCode, isErrorCode } from '@projo/shared'

import { accountErrorStatus } from './error-mapping/account.ts'
import { authErrorStatus } from './error-mapping/auth.ts'
import { catalogErrorStatus } from './error-mapping/catalog.ts'
import { commonErrorStatus } from './error-mapping/common.ts'
import { configErrorStatus } from './error-mapping/config.ts'
import { dataErrorStatus } from './error-mapping/data.ts'
import { dbErrorStatus } from './error-mapping/db.ts'
import { demoErrorStatus } from './error-mapping/demo.ts'
import { fsErrorStatus } from './error-mapping/fs.ts'
import { imageErrorStatus } from './error-mapping/image.ts'
import { itemErrorStatus } from './error-mapping/item.ts'
import { jobErrorStatus } from './error-mapping/job.ts'
import { libraryErrorStatus } from './error-mapping/library.ts'
import { mediaErrorStatus } from './error-mapping/media.ts'
import { metadataErrorStatus } from './error-mapping/metadata.ts'
import { notificationErrorStatus } from './error-mapping/notification.ts'
import { oauthErrorStatus } from './error-mapping/oauth.ts'
import { playbackErrorStatus } from './error-mapping/playback.ts'
import { profileErrorStatus } from './error-mapping/profile.ts'
import { progressErrorStatus } from './error-mapping/progress.ts'
import { scanErrorStatus } from './error-mapping/scan.ts'
import { segmentErrorStatus } from './error-mapping/segment.ts'
import { setupErrorStatus } from './error-mapping/setup.ts'
import { sourceErrorStatus } from './error-mapping/source.ts'
import { tvErrorStatus } from './error-mapping/tv.ts'
import type { ErrorStatusCode } from './error-mapping/types.ts'
import { updateErrorStatus } from './error-mapping/update.ts'

export const errorStatusByCode: Record<ErrorCode, ErrorStatusCode> = {
  ...accountErrorStatus,
  ...authErrorStatus,
  ...catalogErrorStatus,
  ...commonErrorStatus,
  ...configErrorStatus,
  ...dataErrorStatus,
  ...dbErrorStatus,
  ...demoErrorStatus,
  ...fsErrorStatus,
  ...imageErrorStatus,
  ...itemErrorStatus,
  ...jobErrorStatus,
  ...libraryErrorStatus,
  ...mediaErrorStatus,
  ...metadataErrorStatus,
  ...notificationErrorStatus,
  ...oauthErrorStatus,
  ...playbackErrorStatus,
  ...profileErrorStatus,
  ...progressErrorStatus,
  ...scanErrorStatus,
  ...segmentErrorStatus,
  ...setupErrorStatus,
  ...sourceErrorStatus,
  ...tvErrorStatus,
  ...updateErrorStatus,
}

export const statusForError = (code: string): ErrorStatusCode =>
  isErrorCode(code) ? errorStatusByCode[code] : 500
