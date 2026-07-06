import { Box, Text } from '@gluestack-ui/themed'
import type { ImportItemStatus } from '../lib/types'

const STATUS_LABEL: Record<ImportItemStatus, string> = {
  unregistered: '未登録',
  registered: '登録済み',
  pending: '待機中',
  fetching: '取得中...',
  success: '成功',
  error: 'エラー',
}

const STATUS_COLOR: Record<ImportItemStatus, { bg: string; fg: string }> = {
  unregistered: { bg: '$backgroundLight100', fg: '$textLight600' },
  registered: { bg: '$backgroundLight100', fg: '$textLight400' },
  pending: { bg: '$backgroundLight100', fg: '$textLight600' },
  fetching: { bg: '$blue50', fg: '$blue600' },
  success: { bg: '$green50', fg: '$green600' },
  error: { bg: '$red50', fg: '$red600' },
}

export function StatusBadge({ status }: { status: ImportItemStatus }) {
  const colors = STATUS_COLOR[status]
  return (
    <Box bg={colors.bg} borderRadius="$full" px="$2.5" py="$0.5" alignSelf="flex-start">
      <Text fontSize="$xs" fontWeight="$medium" color={colors.fg}>
        {STATUS_LABEL[status]}
      </Text>
    </Box>
  )
}
