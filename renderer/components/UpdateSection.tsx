import {
  Box,
  Button,
  ButtonText,
  HStack,
  Progress,
  ProgressFilledTrack,
  Spinner,
  Text,
  VStack,
} from '@gluestack-ui/themed'
import { useUpdater } from '../lib/updater'
import type { UpdaterPhase } from '../lib/types'

const STATUS_LABEL: Record<UpdaterPhase, string> = {
  idle: 'まだ確認していません',
  checking: '更新を確認しています...',
  upToDate: '最新の状態です',
  available: '新しいバージョンがあります',
  devBuild: '開発ビルドでは更新を行いません',
  downloading: 'ダウンロードしています...',
  verifying: 'ファイルを検証しています...',
  launching: 'インストーラーを起動しています...',
  error: '更新を完了できませんでした',
}

function shortCommit(commit: string | null): string {
  return commit ? commit.slice(0, 7) : ''
}

function describe(version: string | null, commit: string | null, fallback = ''): string {
  const base = version ? `v${version}` : fallback
  const short = shortCommit(commit)
  return short ? `${base} (${short})` : base
}

function megabytes(bytes: number): string {
  return (bytes / 1024 / 1024).toFixed(1)
}

function formatDate(value: string | null): string {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('ja-JP')
}

export function UpdateSection() {
  const { state, check, install, openRelease } = useUpdater()
  if (!state) return null

  const { phase, build, latest, progress } = state
  const installing = phase === 'downloading' || phase === 'verifying' || phase === 'launching'
  const busy = installing || phase === 'checking'
  const percent = progress ? (progress.received / Math.max(progress.total, 1)) * 100 : 0
  const notes =
    latest?.notes
      .replace(/\r/g, '')
      .replace(/^#{1,6}\s*/gm, '')
      .replace(/\n{2,}/g, '\n')
      .trim()
      .slice(0, 300) ?? ''

  return (
    <VStack space="sm" nativeID="updates">
      <VStack space="xs">
        <Text fontSize="$sm" fontWeight="$semibold" color="$textLight900">
          アップデート
        </Text>
        <Text fontSize="$xs" color="$textLight500">
          現在のバージョン: {describe(build.version, build.commit)}
        </Text>
      </VStack>

      <HStack space="sm" alignItems="center">
        <Button variant="outline" size="sm" onPress={check} isDisabled={busy}>
          {phase === 'checking' ? <Spinner size="small" mr="$2" /> : null}
          <ButtonText>更新を確認</ButtonText>
        </Button>
        <Text fontSize="$sm" color={phase === 'upToDate' ? '$green600' : '$textLight600'}>
          {STATUS_LABEL[phase]}
        </Text>
      </HStack>

      {state.error ? (
        <Box bg="$red50" borderRadius="$md" p="$3">
          <Text color="$red600" fontSize="$sm">
            {state.error}
          </Text>
        </Box>
      ) : null}

      {latest && (state.available || installing) ? (
        <Box borderWidth={1} borderColor="$borderLight300" borderRadius="$md" bg="$backgroundLight50" p="$3">
          <VStack space="sm">
            <HStack space="sm" alignItems="center" justifyContent="space-between">
              <Text fontSize="$sm" fontWeight="$semibold" color="$textLight900">
                {describe(latest.version, latest.commit, latest.tag)}
              </Text>
              <Text fontSize="$xs" color="$textLight500">
                {formatDate(latest.publishedAt)}
              </Text>
            </HStack>
            {installing ? (
              <VStack space="xs">
                <Progress value={phase === 'downloading' ? percent : 100} size="sm">
                  <ProgressFilledTrack />
                </Progress>
                {progress ? (
                  <Text fontSize="$xs" color="$textLight500">
                    {megabytes(progress.received)} / {megabytes(progress.total)} MB
                  </Text>
                ) : null}
              </VStack>
            ) : (
              <HStack space="sm" alignItems="center">
                {state.canInstall ? (
                  <Button size="sm" onPress={install}>
                    <ButtonText>{phase === 'error' ? '再試行' : 'ダウンロードして更新'}</ButtonText>
                  </Button>
                ) : (
                  <Text fontSize="$xs" color="$textLight500">
                    アプリ内の更新はWindows版でのみ利用できます。
                  </Text>
                )}
                <Button variant="link" size="sm" onPress={openRelease}>
                  <ButtonText>リリースを見る</ButtonText>
                </Button>
              </HStack>
            )}
            {notes && !installing ? (
              <Text fontSize="$xs" color="$textLight600" numberOfLines={3}>
                {notes}
              </Text>
            ) : null}
          </VStack>
        </Box>
      ) : null}
    </VStack>
  )
}
