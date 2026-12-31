import Foundation
import Vision

// Keep confidence alongside normalized image coordinates. Do not fill invisible joints.
let names: [VNHumanBodyPoseObservation.JointName] = [
    .nose, .neck, .leftShoulder, .rightShoulder, .leftElbow, .rightElbow,
    .leftWrist, .rightWrist, .leftHip, .rightHip, .leftKnee, .rightKnee,
    .leftAnkle, .rightAnkle, .leftEar, .rightEar
]
for path in CommandLine.arguments.dropFirst() {
    do { try autoreleasepool {
        let input = VNImageRequestHandler(url: URL(fileURLWithPath: path))
        let request = VNDetectHumanBodyPoseRequest()
        try input.perform([request])
        let people = try (request.results ?? []).map { pose -> [String: [Double]] in
            var joints: [String: [Double]] = [:]
            for name in names {
                let p = try pose.recognizedPoint(name)
                guard p.confidence > 0 else { continue }
                joints[name.rawValue.rawValue] = [p.location.x, 1 - p.location.y, Double(p.confidence)]
            }
            return joints
        }
        let data = try JSONSerialization.data(withJSONObject: ["path":path, "people":people], options:[.sortedKeys])
        print(String(decoding: data, as: UTF8.self))
    }
    } catch { FileHandle.standardError.write(Data("Cannot detect pose in \(path)\n".utf8)); exit(1) }
}
