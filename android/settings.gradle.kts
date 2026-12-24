/* Googleovo zrcalo Maven Centrala je prvo: Central GitHubovim poslužiteljima povremeno vraća 429 (previše zahtjeva) */
pluginManagement { repositories { google(); maven("https://maven-central.storage-download.googleapis.com/maven2/"); mavenCentral(); gradlePluginPortal() } }
dependencyResolutionManagement { repositories { google(); maven("https://maven-central.storage-download.googleapis.com/maven2/"); mavenCentral() } }
rootProject.name = "PawToPaw"
include(":app")
