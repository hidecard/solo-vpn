allprojects {
    repositories {
        google()
        mavenCentral()
        // flutter_sing_box's sing-box libbox
        // (com.github.singbox-libbox:libbox-android) is hosted on JitPack,
        // as in the plugin's example app android/build.gradle.kts.
        maven("https://jitpack.io")
    }
}

val newBuildDir: Directory =
    rootProject.layout.buildDirectory
        .dir("../../build")
        .get()
rootProject.layout.buildDirectory.value(newBuildDir)

subprojects {
    val newSubprojectBuildDir: Directory = newBuildDir.dir(project.name)
    project.layout.buildDirectory.value(newSubprojectBuildDir)
}
subprojects {
    project.evaluationDependsOn(":app")
}

tasks.register<Delete>("clean") {
    delete(rootProject.layout.buildDirectory)
}
