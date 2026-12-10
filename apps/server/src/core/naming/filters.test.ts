import { describe, expect, test } from 'bun:test'

import { filterFile, isBonusDirectoryName, isBonusFileName, MIN_VIDEO_SIZE_BYTES } from './filters'

const BIG = 50_000_000

describe('filterFile (§7.2 filtre, §7.3 extensions)', () => {
  test.each(['mkv', 'mp4', 'm4v', 'mov', 'avi', 'webm', 'ts', 'm2ts', 'wmv', 'MKV'])(
    'vidéo .%s',
    (extension) => {
      expect(filterFile({ relativePath: `Film.${extension}`, sizeBytes: BIG })).toEqual({
        kind: 'video',
      })
    },
  )

  test.each(['srt', 'ass', 'ssa', 'vtt', 'sub', 'idx', 'sup'])('sous-titre .%s', (extension) => {
    expect(filterFile({ relativePath: `Film.fr.${extension}`, sizeBytes: 10 })).toEqual({
      kind: 'subtitle',
    })
  })

  test.each([
    'Film.mkv.part',
    'Film.mkv.!qB',
    'Film.mkv.!qb',
    'Film.crdownload',
    'Film.mkv.tmp',
    'Film.partial',
    'Film.mkv.aria2',
    'Film.download',
    'Film.mkv.bak',
  ])('incomplet : %s', (relativePath) => {
    expect(filterFile({ relativePath, sizeBytes: BIG })).toEqual({
      kind: 'ignored',
      reason: 'incomplete',
    })
  })

  test.each(['Film.nfo', 'poster.jpg', 'Film.txt', 'Film'])('pas un média : %s', (relativePath) => {
    expect(filterFile({ relativePath, sizeBytes: BIG })).toEqual({
      kind: 'ignored',
      reason: 'not_media',
    })
  })

  test('taille < 1 Mo', () => {
    expect(filterFile({ relativePath: 'Film.mkv', sizeBytes: MIN_VIDEO_SIZE_BYTES - 1 })).toEqual({
      kind: 'ignored',
      reason: 'too_small',
    })
    expect(filterFile({ relativePath: 'Film.mkv', sizeBytes: MIN_VIDEO_SIZE_BYTES })).toEqual({
      kind: 'video',
    })
  })
})

describe('bonus (§8.5)', () => {
  test.each(['Bonus', 'BONUS', 'bonuses', 'Supplements', 'Suppléments', 'SUPPLÉMENTS'])(
    'dossier %s',
    (folder) => {
      expect(isBonusDirectoryName(folder)).toBe(true)
      expect(filterFile({ relativePath: `Show/${folder}/Episode 1.mkv`, sizeBytes: BIG })).toEqual({
        kind: 'ignored',
        reason: 'bonus',
      })
    },
  )

  test.each(['Bonus Track', 'Livres I a VI + Bonus', 'Supplement'])(
    'pas un dossier bonus : %s',
    (folder) => {
      expect(isBonusDirectoryName(folder)).toBe(false)
    },
  )

  test.each([
    'Show - NCOP.mkv',
    'Show - NCED 01.mkv',
    'Show NCOP01.mkv',
    'Show.NCED2.mkv',
    'Show_NCOP1v2.mkv',
    'Show [NCED].mkv',
    'Show (NCOP 2).mkv',
    'ncop.mkv',
  ])('ouverture ou fin sans générique : %s', (name) => {
    expect(isBonusFileName(name)).toBe(true)
  })

  test.each(['Show S01E01.mkv', 'Ncopper.mkv', 'Show - NCOPS.mkv', 'Advanced.mkv', 'NCO P.mkv'])(
    'pas un bonus : %s',
    (name) => {
      expect(isBonusFileName(name)).toBe(false)
    },
  )
})
