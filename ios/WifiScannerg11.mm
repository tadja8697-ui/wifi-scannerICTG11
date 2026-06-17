#import "WifiScannerg11.h"

@implementation WifiScannerg11
- (NSNumber *)multiply:(double)a b:(double)b {
    NSNumber *result = @(a * b);

    return result;
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params
{
    return std::make_shared<facebook::react::NativeWifiScannerg11SpecJSI>(params);
}

+ (NSString *)moduleName
{
  return @"WifiScannerg11";
}

@end
