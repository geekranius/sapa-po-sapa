plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.pawtopaw.app"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.pawtopaw.app"
        minSdk = 26
        targetSdk = 35
        /* 100 +: brojanje buildova u ovom repozitoriju kreće ispočetka, a nadogradnja traži veći broj od već instaliranog */
        versionCode = 100 + (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
        versionName = "0.3." + (System.getenv("GITHUB_RUN_NUMBER") ?: "0")
        /* odakle se aplikacija nadograđuje (Updater.kt) */
        resValue("string", "update_base", "https://github.com/geekranius/sapa-po-sapa/releases/download/android-latest")
        /* odakle dolazi aplikacija za Garmin sat (GarminCable.kt) */
        resValue("string", "garmin_base", "https://github.com/geekranius/sapa-po-sapa/releases/download/garmin-latest")
        manifestPlaceholders["cleartext"] = "false"
    }
    /* Ključ za potpis nikad nije u repozitoriju: CI ga stavlja u privremenu datoteku iz tajni ANDROID_KEYSTORE_BASE64
       i ANDROID_KEYSTORE_PASSWORD (.github/workflows/android.yml). Bez njih se gradi nepotpisani APK. */
    val keystore = System.getenv("ANDROID_KEYSTORE_FILE")
    signingConfigs {
        if (keystore != null) create("sideload") {
            storeFile = file(keystore)
            storePassword = System.getenv("ANDROID_KEYSTORE_PASSWORD")
            keyAlias = "paw"
            keyPassword = System.getenv("ANDROID_KEYSTORE_PASSWORD")
        }
    }
    buildTypes {
        /* samo za test nadogradnje na emulatoru (android/update-test.py): izdanje s lokalnog poslužitelja */
        debug {
            System.getenv("PAW_UPDATE_BASE")?.let { resValue("string", "update_base", it); manifestPlaceholders["cleartext"] = "true" }
        }
        release {
            isMinifyEnabled = false
            if (keystore != null) signingConfig = signingConfigs.getByName("sideload")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    androidResources { noCompress += "tflite" }
    lint { abortOnError = false; checkReleaseBuilds = false }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("com.google.androidbrowserhelper:androidbrowserhelper:2.5.0")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("org.tensorflow:tensorflow-lite:2.16.1")   // YAMNet za slušanje pucnjave
    testImplementation("junit:junit:4.13.2")
}
