import { Box, Text, Button, ButtonText, VStack, HStack } from '@gluestack-ui/themed'

interface PathFieldProps {
  label: string
  description?: string
  value: string | null
  placeholder: string
  onBrowse: () => void
}

export function PathField({ label, description, value, placeholder, onBrowse }: PathFieldProps) {
  return (
    <VStack space="xs">
      <Text fontSize="$sm" fontWeight="$semibold" color="$textLight900">
        {label}
      </Text>
      {description ? (
        <Text fontSize="$xs" color="$textLight500">
          {description}
        </Text>
      ) : null}
      <HStack space="sm" alignItems="center">
        <Box
          flex={1}
          borderWidth={1}
          borderColor="$borderLight300"
          borderRadius="$md"
          bg="$backgroundLight50"
          px="$3"
          py="$2.5"
        >
          <Text fontSize="$sm" color={value ? '$textLight900' : '$textLight400'} numberOfLines={1}>
            {value ?? placeholder}
          </Text>
        </Box>
        <Button variant="outline" size="sm" onPress={onBrowse}>
          <ButtonText>参照...</ButtonText>
        </Button>
      </HStack>
    </VStack>
  )
}
