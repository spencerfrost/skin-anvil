import { Config } from "@remotion/cli/config";

Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(95);
Config.setCodec("h264");
Config.setCrf(16);
// The 3D player is WebGL; headless Chrome needs ANGLE on EGL (GPU); use --gl=swangle if a machine has no GPU.
Config.setChromiumOpenGlRenderer("angle-egl");
