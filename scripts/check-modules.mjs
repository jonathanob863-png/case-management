import { modules, curriculum } from '../server/training/curriculum.ts';

const withVideo = modules.filter(m => m.videoUrl);
const withoutVideo = modules.filter(m => !m.videoUrl);
console.log('Total modules:', modules.length);
console.log('With video:', withVideo.length);
console.log('Without video:', withoutVideo.length);
if (withoutVideo.length > 0) {
  console.log('Without video IDs:', withoutVideo.map(m => m.id).join(', '));
}

// Check tracks
for (const [trackId, track] of Object.entries(curriculum)) {
  console.log(`\nTrack: ${track.name} (${trackId})`);
  console.log(`  Modules: ${track.moduleIds.length}`);
  console.log(`  Assignments: ${track.assignmentIds.length}`);
}
