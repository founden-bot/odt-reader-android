plugins { id("com.android.test") }

// An app of its own that uses ODT Reader the way a person does, through the screen, so the release build itself is tried as it ships.
android {
    namespace = "co.slashtype.opendocument.walk"
    compileSdk { version = release(37) { minorApiLevel = 2 } }
    defaultConfig { minSdk = 26; targetSdk = 36; testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner" }
    buildTypes { create("walk") { isDebuggable = true; signingConfig = getByName("debug").signingConfig; matchingFallbacks += "release" } }
    targetProjectPath = ":app"
    experimentalProperties["android.experimental.self-instrumenting"] = true
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
}
androidComponents { beforeVariants(selector().all()) { it.enable = it.buildType == "walk" } }

dependencies {
    implementation("androidx.core:core-ktx:1.20.0")
    implementation("androidx.test:runner:1.7.0")
    implementation("androidx.test.ext:junit:1.3.0")
    implementation("androidx.test.uiautomator:uiautomator:2.4.1")
}
