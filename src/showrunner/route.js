export async function mountShowrunnerRoute(root) {
	const { mountShowrunnerSpike } = await import("./mount.jsx");
	return mountShowrunnerSpike(root);
}
