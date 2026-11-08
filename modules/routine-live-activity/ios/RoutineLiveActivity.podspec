Pod::Spec.new do |s|
  s.name = 'RoutineLiveActivity'
  s.version = '0.1.0'
  s.summary = 'Focus and rest countdown on the Lock Screen (Live Activity)'
  s.description = s.summary
  s.license = { :type => 'MIT' }
  s.author = 'Calendar'
  s.homepage = 'https://github.com/Apple7575/calendar'
  s.source = { :git => 'https://github.com/Apple7575/calendar.git' }
  s.platforms = { :ios => '16.4' }
  s.swift_version = '5.0'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.{h,m,mm,swift}'
  # ActivityKit exists from iOS 16.1; weak so a missing framework never stops the app from launching.
  s.weak_frameworks = 'ActivityKit'
end
