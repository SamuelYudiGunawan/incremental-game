// DTO kept for backward compatibility, but scoreIncrement is now optional
// Points earned are calculated from level in the service
export class UpdateScoreDto {
  // scoreIncrement is optional and ignored - points earned = level
}
