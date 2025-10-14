import * as THREE from 'three';
import { SimplexNoise } from 'three/examples/jsm/math/SimplexNoise.js'; 
import { RNG } from './rng';
import { blocks } from './blocks';

const geometry = new THREE.BoxGeometry();

const material = new THREE.MeshLambertMaterial();

export class World extends THREE.Group {

    data = [];

    params = {
        seed: 0,
        terrain: {
            scale : 30,
            magnitude : 0.5,
            offset : 0.2
        }
    };

    constructor(size = { width: 64, height: 32 }) {
        super();
        this.size = size;
    }

    // Main function to generate the terrain and create visible meshes
    generate() {
        this.initializeTerrain();
        this.generateTerrain();  // Create internal block data structure
        this.generateMeshes();   // Convert block data into visible 3D cubes
    }

   
    /**
     * initialize the world terrain data
     */
    initializeTerrain() {
        this.data = [];

        for (let x = 0; x < this.size.width; x++) {
            const slice = []; // Holds Y/Z data for this X slice

            for (let y = 0; y < this.size.height; y++) {
                const row = []; // Holds Z data for this Y level

                for (let z = 0; z < this.size.width; z++) {
                    // Each block has an ID (1 = visible) and an instance reference
                    row.push({
                        id: blocks.empty.id,
                        instanceId: null
                    });
                }
                slice.push(row);
            }

            // Push the slice into the main world data
            this.data.push(slice);
        }
    }


    generateTerrain(){

        const rng = new RNG(this.params.seed);

        const simplex = new SimplexNoise(rng);

        for(let x = 0; x < this.size.width; x++){
            for(let z = 0; z < this.size.width; z++){

                 //compute the noise value at this x-z location
                const value = simplex.noise(
                    x / this.params.terrain.scale,
                    z / this.params.terrain.scale
                );

                //Scale the noise based on the magnitude/offset
                const scaledNoise = this.params.terrain.offset + this.params.terrain.magnitude * value;

                //computing the height of terrain at this x-z location
                let height = Math.floor(this.size.height * scaledNoise);

                //Clamping height between 0 and max height
                height = Math.max(0, Math.min(height, this.size.height - 1));

                //Fill in all blocks at or below terrain height
                for(let y = 0; y <= this.size.height; y++){
                    if(y < height){
                        this.setBlockId(x,y,z,blocks.dirt.id);
                    } else if(y === height){
                        this.setBlockId(x,y,z, blocks.grass.id);
                    } else{
                        this.setBlockId(x,y,z, blocks.empty.id);
                    }
                }
            }
        }
    }

    // Generate visible 3D cubes (meshes) from the block data
    generateMeshes() {

        this.clear(); // Remove previous meshes from the scene

        // Calculate maximum number of possible cubes
        const maxCount = this.size.width * this.size.width * this.size.height;

        // Create an instanced mesh (many cubes drawn efficiently as one object)
        const mesh = new THREE.InstancedMesh(geometry, material, maxCount);
        mesh.count = 0; // Start with 0 active instances

        const matrix = new THREE.Matrix4(); // Used to position each cube

        // Triple nested loop to go through all coordinates (x, y, z)
        for (let x = 0; x < this.size.width; x++) {
            for (let y = 0; y < this.size.height; y++) {
                for (let z = 0; z < this.size.width; z++) {

                    // Get block data at this coordinate
                    const blockId = this.getBlocks(x, y, z).id;
                    const blockType = Object.values(blocks).find(x => x.id === blockId);
                    const instanceId = mesh.count;

                    // Only render blocks that have an ID (id != 0)
                    if (blockId !== blocks.empty.id && !this.isBlockObscured(x,y,z)) {
                         
                        matrix.setPosition(x + 0.5, y + 0.5, z + 0.5);
                        mesh.setMatrixAt(instanceId, matrix);
                        mesh.setColorAt(instanceId, new THREE.Color(blockType.color));
                        this.setBlockInstanceId(x, y, z, instanceId);
                        mesh.count++;
                    }
                }
            }
        }

        this.add(mesh);
    }

    /**
     * Gets the block data at (x, y, z)
     * @param {number} x
     * @param {number} y
     * @param {number} z
     * @returns {{id: number, instanceId: number}}
     */
    getBlocks(x, y, z) {
        if (this.inBounds(x, y, z)) {
            return this.data[x][y][z];
        } else {
            return null;
        }
    }

    /**
     * Sets the instanceId for the block at (x, y, z)
     * Used to track which instance in the InstancedMesh corresponds to which block
     */
    setBlockInstanceId(x, y, z, instanceId) {
        if (this.inBounds(x, y, z)) {
            this.data[x][y][z].instanceId = instanceId;
        }
    }

    /**
     * Sets the block ID at (x, y, z)
     * ID determines if a block should be visible (1 = visible, 0 = air)
     */
    setBlockId(x, y, z, id) {
        if (this.inBounds(x, y, z)) {
            this.data[x][y][z].id = id;
        }
    }

    /**
     * Checks if the given coordinates are inside the world boundaries
     * @param {number} x
     * @param {number} y
     * @param {number} z
     * @returns {boolean}
     */
    inBounds(x, y, z) {
        if (
            x >= 0 && x < this.size.width &&
            y >= 0 && y < this.size.height &&
            z >= 0 && z < this.size.width
        ) {
            return true;
        } else {
            return false;
        }
    }

    isBlockObscured(x,y,z){
        const up = this.getBlocks(x,y +1, z)?.id ?? blocks.empty.id;
        const down = this.getBlocks(x,y -1, z)?.id ?? blocks.empty.id;
        const left = this.getBlocks(x + 1, y, z)?.id ?? blocks.empty.id;
        const right = this.getBlocks(x-1, y, z)?.id ?? blocks.empty.id;
        const forward = this.getBlocks(x,y,z + 1)?.id ?? blocks.empty.id;
        const back = this.getBlocks(x,y,z - 1)?.id ?? blocks.empty.id;

        if(up === blocks.empty.id ||
           down === blocks.empty.id ||
           left === blocks.empty.id ||
           right === blocks.empty.id ||
           forward === blocks.empty.id ||
           back === blocks.empty.id 
        ) {
            return false;
        } else{
            return true;
        }
    }
}
